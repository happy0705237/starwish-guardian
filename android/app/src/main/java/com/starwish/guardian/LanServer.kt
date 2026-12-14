package com.starwish.guardian

import android.content.res.AssetManager
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.EOFException
import java.io.IOException
import java.io.OutputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 纯 Kotlin 原生局域网 HTTP + RFC 6455 WebSocket 服务器。
 * 与 lan/server.mjs 100% 逐字段共用同一套 /api/lan 与 /ws 协议。
 */
class LanServer(private val assets: AssetManager) {

    companion object {
        private const val WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        private const val ROOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        private const val TOKEN_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
        private const val MAX_FRAME_BYTES = 512 * 1024
        private const val IDLE_TIMEOUT_MS = 35_000L
        private const val ROOM_EXPIRE_MS = 120_000L
        private const val ROOM_MAX_IDLE_MS = 15 * 60_000L

        private val EXCLUDED_IFACE = Regex(
            "(rmnet|ccmni|pdp|wwan|^lo$|dummy|tun|tap|veth|docker|br-|vmnet|vbox|utun|tailscale|^wg|zerotier|vethernet|bluetooth)",
            RegexOption.IGNORE_CASE
        )
        private val HOTSPOT_IFACE = Regex(
            "^(ap\\d*|swlan\\d*|wlan1|softap|rndis|hotspot)",
            RegexOption.IGNORE_CASE
        )

        private val MIME_TYPES = mapOf(
            ".html" to "text/html; charset=utf-8",
            ".htm" to "text/html; charset=utf-8",
            ".js" to "application/javascript; charset=utf-8",
            ".mjs" to "application/javascript; charset=utf-8",
            ".css" to "text/css; charset=utf-8",
            ".json" to "application/json; charset=utf-8",
            ".woff2" to "font/woff2",
            ".woff" to "font/woff",
            ".png" to "image/png",
            ".jpg" to "image/jpeg",
            ".jpeg" to "image/jpeg",
            ".svg" to "image/svg+xml",
            ".ico" to "image/x-icon",
            ".txt" to "text/plain; charset=utf-8"
        )
    }

    private data class HostEntry(val ip: String, val label: String, val iface: String, val score: Int)
    private data class Slot(val token: String, @Volatile var client: WsClient?, @Volatile var offlineAt: Long = 0L)
    private class Room(
        val code: String,
        val host: Slot,
        @Volatile var guest: Slot? = null,
        @Volatile var updatedAt: Long = System.currentTimeMillis()
    )

    private val random = SecureRandom()
    private val running = AtomicBoolean(false)
    private val workerPool = Executors.newCachedThreadPool()
    private val sweeper: ScheduledExecutorService = Executors.newSingleThreadScheduledExecutor()
    private val rooms = ConcurrentHashMap<String, Room>()
    private val clients = CopyOnWriteArraySet<WsClient>()
    private val roomLock = Any()

    @Volatile
    private var serverSocket: ServerSocket? = null

    @Volatile
    var port: Int = 8765
        private set

    fun start(preferredPort: Int = 8765, maxTries: Int = 20): Int {
        if (running.get()) return port
        var bound: ServerSocket? = null
        var boundPort = preferredPort
        for (i in 0 until maxTries) {
            val tryPort = preferredPort + i
            try {
                val ss = ServerSocket()
                ss.reuseAddress = true
                ss.bind(InetSocketAddress("0.0.0.0", tryPort))
                bound = ss
                boundPort = tryPort
                break
            } catch (_: IOException) {
                // port in use, try next
            }
        }
        val socket = bound ?: throw IOException("Unable to bind LAN server port")
        serverSocket = socket
        port = boundPort
        running.set(true)

        workerPool.execute {
            while (running.get()) {
                try {
                    val clientSocket = socket.accept()
                    workerPool.execute { handleConnection(clientSocket) }
                } catch (_: IOException) {
                    if (!running.get()) break
                }
            }
        }

        sweeper.scheduleAtFixedRate({ sweepStale() }, 10, 10, TimeUnit.SECONDS)
        return port
    }

    fun stop() {
        if (!running.compareAndSet(true, false)) return
        try { serverSocket?.close() } catch (_: Exception) {}
        serverSocket = null
        for (c in clients) c.terminate()
        clients.clear()
        rooms.clear()
        sweeper.shutdownNow()
        workerPool.shutdownNow()
    }

    fun lanInfoJson(): String {
        val obj = JSONObject()
        obj.put("port", port)
        val arr = JSONArray()
        val hosts = listLanHosts()
        for ((idx, h) in hosts.withIndex()) {
            val item = JSONObject()
            item.put("ip", h.ip)
            item.put("label", h.label)
            item.put("iface", h.iface)
            item.put("preferred", idx == 0)
            arr.put(item)
        }
        obj.put("hosts", arr)
        return obj.toString()
    }

    private fun isValidLanIpv4(ip: String): Boolean {
        val parts = ip.split('.').mapNotNull { it.toIntOrNull() }
        if (parts.size != 4 || parts.any { it < 0 || it > 255 }) return false
        val a = parts[0]
        val b = parts[1]
        if (a == 127) return false
        if (a == 169 && b == 254) return false
        if (a == 100 && b in 64..127) return false
        if (a == 0 || a >= 224) return false
        return true
    }

    private fun classifyHost(iface: String, ip: String): Pair<Int, String> {
        val parts = ip.split('.').map { it.toInt() }
        val a = parts[0]
        val b = parts[1]
        val c = parts[2]
        val hotspotSubnet = a == 192 && b == 168 && (c == 43 || c == 137 || c == 42 || c == 49)
        if (HOTSPOT_IFACE.containsMatchIn(iface) || hotspotSubnet) {
            return 100 to "个人热点"
        }
        if (a == 192 && b == 168) return 75 to "局域网 Wi-Fi"
        if (a == 10 || (a == 172 && b in 16..31)) return 60 to "局域网"
        return 30 to "本机网络"
    }

    private fun listLanHosts(): List<HostEntry> {
        val seen = HashSet<String>()
        val result = ArrayList<HostEntry>()
        try {
            val ifaces = NetworkInterface.getNetworkInterfaces()
            while (ifaces != null && ifaces.hasMoreElements()) {
                val nif = ifaces.nextElement()
                val name = nif.name ?: continue
                if (!nif.isUp || nif.isLoopback || EXCLUDED_IFACE.containsMatchIn(name)) continue
                val addrs = nif.inetAddresses
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement()
                    if (addr !is Inet4Address || addr.isLoopbackAddress) continue
                    val ip = addr.hostAddress ?: continue
                    if (!isValidLanIpv4(ip) || !seen.add(ip)) continue
                    val (score, label) = classifyHost(name, ip)
                    result.add(HostEntry(ip, label, name, score))
                }
            }
        } catch (_: Exception) {}
        result.sortWith(compareByDescending<HostEntry> { it.score }.thenBy { it.ip })
        if (result.isEmpty()) {
            result.add(HostEntry("127.0.0.1", "本机测试", "lo", 10))
        }
        return result
    }

    private fun handleConnection(socket: Socket) {
        try {
            socket.tcpNoDelay = true
            socket.soTimeout = 15_000
            val input = BufferedInputStream(socket.getInputStream())
            val output = socket.getOutputStream()

            val requestLine = readHttpLine(input) ?: run { socket.close(); return }
            val parts = requestLine.split(' ')
            if (parts.size < 2) { socket.close(); return }
            val method = parts[0].uppercase(Locale.US)
            val rawTarget = parts[1]

            val headers = HashMap<String, String>()
            while (true) {
                val line = readHttpLine(input) ?: break
                if (line.isEmpty()) break
                val colon = line.indexOf(':')
                if (colon > 0) {
                    val k = line.substring(0, colon).trim().lowercase(Locale.US)
                    val v = line.substring(colon + 1).trim()
                    headers[k] = v
                }
            }

            val qIndex = rawTarget.indexOf('?')
            val rawPath = if (qIndex >= 0) rawTarget.substring(0, qIndex) else rawTarget
            val pathname = try {
                URLDecoder.decode(rawPath, "UTF-8")
            } catch (_: Exception) {
                rawPath
            }

            if (pathname == "/ws" && headers["upgrade"]?.equals("websocket", ignoreCase = true) == true) {
                val wsKey = headers["sec-websocket-key"]
                if (wsKey.isNullOrBlank()) {
                    sendHttpText(output, 400, "Bad Request", "Missing Sec-WebSocket-Key")
                    socket.close()
                    return
                }
                val accept = computeWsAccept(wsKey.trim())
                val handshake =
                    "HTTP/1.1 101 Switching Protocols\r\n" +
                    "Upgrade: websocket\r\n" +
                    "Connection: Upgrade\r\n" +
                    "Sec-WebSocket-Accept: $accept\r\n\r\n"
                output.write(handshake.toByteArray(StandardCharsets.US_ASCII))
                output.flush()
                socket.soTimeout = 0
                val client = WsClient(socket, DataInputStream(input), output)
                clients.add(client)
                client.readLoop()
                return
            }

            if (pathname == "/api/lan") {
                val json = lanInfoJson().toByteArray(StandardCharsets.UTF_8)
                sendHttpBytes(output, 200, "OK", "application/json; charset=utf-8", json, "no-store")
                socket.close()
                return
            }

            if (method != "GET" && method != "HEAD") {
                sendHttpText(output, 405, "Method Not Allowed", "Method Not Allowed")
                socket.close()
                return
            }

            serveAsset(pathname, method == "HEAD", output)
            socket.close()
        } catch (_: Exception) {
            try { socket.close() } catch (_: Exception) {}
        }
    }

    private fun serveAsset(pathname: String, headOnly: Boolean, output: OutputStream) {
        val clean = pathname.trimStart('/')
        val rel = if (clean.isEmpty()) "index.html" else clean
        if (rel.contains("..") || rel.contains('\\')) {
            sendHttpText(output, 403, "Forbidden", "Forbidden")
            return
        }
        val assetPath = "www/$rel"
        val bytes = try {
            assets.open(assetPath).use { it.readBytes() }
        } catch (_: IOException) {
            sendHttpText(output, 404, "Not Found", "Not Found")
            return
        }
        val dot = rel.lastIndexOf('.')
        val ext = if (dot >= 0) rel.substring(dot).lowercase(Locale.US) else ""
        val mime = MIME_TYPES[ext] ?: "application/octet-stream"
        val cache = if (ext == ".woff2" || ext == ".png" || ext == ".jpg" || ext == ".jpeg") {
            "public, max-age=3600"
        } else {
            "no-cache"
        }
        sendHttpBytes(output, 200, "OK", mime, bytes, cache, headOnly)
    }

    private fun readHttpLine(input: BufferedInputStream): String? {
        val baos = ByteArrayOutputStream()
        var prev = -1
        while (true) {
            val b = input.read()
            if (b == -1) return if (baos.size() == 0) null else baos.toString("UTF-8")
            if (b == '\n'.code) {
                val arr = baos.toByteArray()
                val end = if (prev == '\r'.code && arr.isNotEmpty()) arr.size - 1 else arr.size
                return String(arr, 0, end, StandardCharsets.UTF_8)
            }
            baos.write(b)
            prev = b
            if (baos.size() > 8192) return null
        }
    }

    private fun sendHttpText(output: OutputStream, status: Int, reason: String, text: String) {
        sendHttpBytes(output, status, reason, "text/plain; charset=utf-8", text.toByteArray(StandardCharsets.UTF_8), "no-store")
    }

    private fun sendHttpBytes(
        output: OutputStream,
        status: Int,
        reason: String,
        contentType: String,
        body: ByteArray,
        cacheControl: String,
        headOnly: Boolean = false
    ) {
        val header =
            "HTTP/1.1 $status $reason\r\n" +
            "Content-Type: $contentType\r\n" +
            "Content-Length: ${body.size}\r\n" +
            "Cache-Control: $cacheControl\r\n" +
            "Access-Control-Allow-Origin: *\r\n" +
            "Connection: close\r\n\r\n"
        output.write(header.toByteArray(StandardCharsets.US_ASCII))
        if (!headOnly) output.write(body)
        output.flush()
    }

    private fun computeWsAccept(key: String): String {
        val md = MessageDigest.getInstance("SHA-1")
        val hash = md.digest((key + WS_MAGIC).toByteArray(StandardCharsets.US_ASCII))
        return Base64.encodeToString(hash, Base64.NO_WRAP)
    }

    private fun randomStr(len: Int, alphabet: String): String {
        val sb = StringBuilder(len)
        for (i in 0 until len) sb.append(alphabet[random.nextInt(alphabet.length)])
        return sb.toString()
    }

    private fun uniqueRoomCode(): String {
        for (i in 0 until 64) {
            val code = randomStr(4, ROOM_CHARS)
            if (!rooms.containsKey(code)) return code
        }
        return randomStr(5, ROOM_CHARS)
    }

    private fun peerSlot(room: Room, role: String?): Slot? = if (role == "host") room.guest else room.host

    private fun handleLeave(client: WsClient) {
        synchronized(roomLock) {
            val code = client.room ?: return
            val role = client.role
            val room = rooms[code]
            client.room = null
            client.role = null
            client.token = null
            if (room == null) return
            if (role == "host") {
                val guestClient = room.guest?.client
                if (guestClient != null && !guestClient.closed) {
                    guestClient.sendJson(JSONObject().put("t", "closed").put("reason", "host_left"))
                    guestClient.room = null
                    guestClient.role = null
                }
                rooms.remove(code)
            } else if (role == "guest") {
                room.guest = null
                room.updatedAt = System.currentTimeMillis()
                val hostClient = room.host.client
                if (hostClient != null && !hostClient.closed) {
                    hostClient.sendJson(
                        JSONObject().put("t", "peer").put("online", false).put("role", "guest").put("left", true)
                    )
                }
            }
            Unit
        }
    }

    private fun handleDisconnect(client: WsClient) {
        clients.remove(client)
        synchronized(roomLock) {
            val code = client.room ?: return
            val room = rooms[code] ?: return
            val slot = if (client.role == "host") room.host else room.guest
            if (slot != null && slot.client === client) {
                slot.client = null
                slot.offlineAt = System.currentTimeMillis()
                room.updatedAt = System.currentTimeMillis()
                val other = peerSlot(room, client.role)?.client
                if (other != null && !other.closed) {
                    other.sendJson(
                        JSONObject().put("t", "peer").put("online", false).put("role", client.role)
                    )
                }
            }
        }
    }

    private fun handleMessage(client: WsClient, raw: String) {
        val msg = try { JSONObject(raw) } catch (_: Exception) { return }
        when (msg.optString("t")) {
            "ping" -> {
                client.sendJson(
                    JSONObject()
                        .put("t", "pong")
                        .put("ts", msg.optLong("ts", 0L))
                        .put("serverTs", System.currentTimeMillis())
                )
            }
            "create" -> {
                synchronized(roomLock) {
                    handleLeave(client)
                    val code = uniqueRoomCode()
                    val token = randomStr(16, TOKEN_CHARS)
                    val room = Room(code, Slot(token, client))
                    rooms[code] = room
                    client.room = code
                    client.role = "host"
                    client.token = token
                    client.sendJson(
                        JSONObject()
                            .put("t", "created")
                            .put("room", code)
                            .put("role", "host")
                            .put("token", token)
                    )
                }
            }
            "join" -> {
                val code = msg.optString("room", "").trim().uppercase(Locale.US)
                synchronized(roomLock) {
                    val room = rooms[code]
                    if (room == null) {
                        client.sendJson(
                            JSONObject().put("t", "error").put("code", "NOT_FOUND")
                                .put("msg", "未找到房间 ${if (code.isEmpty()) "----" else code}，请核对 4 位房间号")
                        )
                        return
                    }
                    val existingGuest = room.guest?.client
                    if (existingGuest != null && !existingGuest.closed) {
                        client.sendJson(
                            JSONObject().put("t", "error").put("code", "FULL").put("msg", "房间已满（最多 2 人）")
                        )
                        return
                    }
                    handleLeave(client)
                    val token = randomStr(16, TOKEN_CHARS)
                    room.guest = Slot(token, client)
                    room.updatedAt = System.currentTimeMillis()
                    client.room = code
                    client.role = "guest"
                    client.token = token
                    val hostClient = room.host.client
                    val hostOnline = hostClient != null && !hostClient.closed
                    client.sendJson(
                        JSONObject()
                            .put("t", "joined")
                            .put("room", code)
                            .put("role", "guest")
                            .put("token", token)
                            .put("peerOnline", hostOnline)
                    )
                    if (hostOnline) {
                        hostClient?.sendJson(
                            JSONObject().put("t", "peer").put("online", true).put("role", "guest")
                        )
                    }
                }
            }
            "rejoin" -> {
                val code = msg.optString("room", "").trim().uppercase(Locale.US)
                val token = msg.optString("token", "")
                synchronized(roomLock) {
                    val room = rooms[code]
                    if (room == null || token.isEmpty()) {
                        client.sendJson(
                            JSONObject().put("t", "error").put("code", "NOT_FOUND").put("msg", "房间已关闭或连接已过期")
                        )
                        return
                    }
                    val (role, slot) = when {
                        room.host.token == token -> "host" to room.host
                        room.guest?.token == token -> "guest" to room.guest
                        else -> null to null
                    }
                    if (role == null || slot == null) {
                        client.sendJson(
                            JSONObject().put("t", "error").put("code", "INVALID_TOKEN").put("msg", "房间身份已失效，请重新加入")
                        )
                        return
                    }
                    val old = slot.client
                    if (old != null && old !== client) {
                        old.room = null
                        old.role = null
                        old.close(1000)
                    }
                    slot.client = client
                    slot.offlineAt = 0L
                    room.updatedAt = System.currentTimeMillis()
                    client.room = code
                    client.role = role
                    client.token = token
                    val other = peerSlot(room, role)?.client
                    val peerOnline = other != null && !other.closed
                    client.sendJson(
                        JSONObject()
                            .put("t", "rejoined")
                            .put("room", code)
                            .put("role", role)
                            .put("token", token)
                            .put("peerOnline", peerOnline)
                    )
                    if (peerOnline) {
                        other?.sendJson(
                            JSONObject().put("t", "peer").put("online", true).put("role", role).put("rejoined", true)
                        )
                    }
                }
            }
            "leave" -> {
                handleLeave(client)
                client.sendJson(JSONObject().put("t", "left"))
            }
            "relay" -> {
                val code = client.room ?: return
                val room = rooms[code] ?: return
                room.updatedAt = System.currentTimeMillis()
                val other = peerSlot(room, client.role)?.client
                if (other != null && !other.closed) {
                    val out = JSONObject()
                        .put("t", "relay")
                        .put("from", client.role)
                        .put("data", msg.opt("data"))
                    other.sendJson(out)
                }
            }
        }
    }

    private fun sweepStale() {
        val now = System.currentTimeMillis()
        for (c in clients) {
            val idle = now - c.lastSeen
            if (idle > IDLE_TIMEOUT_MS) c.terminate()
            else if (idle > 12_000L) c.sendPing()
        }
        synchronized(roomLock) {
            val it = rooms.entries.iterator()
            while (it.hasNext()) {
                val (_, room) = it.next()
                val hostOn = room.host.client?.let { !it.closed } == true
                val guestOn = room.guest?.client?.let { !it.closed } == true
                if (!hostOn && !guestOn && now - room.updatedAt > ROOM_EXPIRE_MS) {
                    it.remove()
                } else if (now - room.updatedAt > ROOM_MAX_IDLE_MS) {
                    for (slot in listOfNotNull(room.host, room.guest)) {
                        slot.client?.let { cl ->
                            if (!cl.closed) {
                                cl.room = null
                                cl.role = null
                                cl.sendJson(JSONObject().put("t", "closed").put("reason", "idle_timeout"))
                            }
                        }
                    }
                    it.remove()
                }
            }
        }
    }

    private inner class WsClient(
        private val socket: Socket,
        private val input: DataInputStream,
        private val output: OutputStream
    ) {
        private val writeLock = Any()
        @Volatile var closed = false
        @Volatile var lastSeen = System.currentTimeMillis()
        @Volatile var room: String? = null
        @Volatile var role: String? = null
        @Volatile var token: String? = null

        fun sendJson(obj: JSONObject): Boolean = sendFrame(0x1, obj.toString().toByteArray(StandardCharsets.UTF_8))

        fun sendPing() {
            sendFrame(0x9, ByteArray(0))
        }

        fun close(code: Int = 1000) {
            if (closed) return
            val payload = byteArrayOf(((code ushr 8) and 0xFF).toByte(), (code and 0xFF).toByte())
            sendFrame(0x8, payload)
            terminate()
        }

        fun terminate() {
            if (closed) return
            closed = true
            try { socket.close() } catch (_: Exception) {}
            handleDisconnect(this)
        }

        private fun sendFrame(opcode: Int, payload: ByteArray): Boolean {
            if (closed) return false
            synchronized(writeLock) {
                if (closed) return false
                return try {
                    val len = payload.size
                    val header = when {
                        len < 126 -> byteArrayOf((0x80 or (opcode and 0x0F)).toByte(), len.toByte())
                        len < 65536 -> byteArrayOf(
                            (0x80 or (opcode and 0x0F)).toByte(),
                            126.toByte(),
                            ((len ushr 8) and 0xFF).toByte(),
                            (len and 0xFF).toByte()
                        )
                        else -> byteArrayOf(
                            (0x80 or (opcode and 0x0F)).toByte(),
                            127.toByte(),
                            0, 0, 0, 0,
                            ((len ushr 24) and 0xFF).toByte(),
                            ((len ushr 16) and 0xFF).toByte(),
                            ((len ushr 8) and 0xFF).toByte(),
                            (len and 0xFF).toByte()
                        )
                    }
                    output.write(header)
                    if (payload.isNotEmpty()) output.write(payload)
                    output.flush()
                    true
                } catch (_: IOException) {
                    terminate()
                    false
                }
            }
        }

        fun readLoop() {
            var fragOp = 0
            val fragBuf = ByteArrayOutputStream()
            try {
                while (!closed) {
                    val b0 = input.readUnsignedByte()
                    val b1 = input.readUnsignedByte()
                    lastSeen = System.currentTimeMillis()

                    val fin = (b0 and 0x80) != 0
                    val opcode = b0 and 0x0F
                    val masked = (b1 and 0x80) != 0
                    var len = (b1 and 0x7F).toLong()
                    if (len == 126L) {
                        len = input.readUnsignedShort().toLong()
                    } else if (len == 127L) {
                        len = input.readLong()
                    }
                    if (len < 0 || len > MAX_FRAME_BYTES) {
                        close(1009)
                        return
                    }
                    val maskKey = if (masked) ByteArray(4).also { input.readFully(it) } else null
                    val payload = ByteArray(len.toInt())
                    input.readFully(payload)
                    if (maskKey != null) {
                        for (i in payload.indices) {
                            payload[i] = (payload[i].toInt() xor maskKey[i and 3].toInt()).toByte()
                        }
                    }

                    when (opcode) {
                        0x8 -> { close(1000); return }
                        0x9 -> sendFrame(0xA, payload) // Pong
                        0xA -> { /* Pong received */ }
                        0x1, 0x2 -> {
                            if (fin) {
                                if (opcode == 0x1) handleMessage(this, String(payload, StandardCharsets.UTF_8))
                            } else {
                                fragOp = opcode
                                fragBuf.reset()
                                fragBuf.write(payload)
                            }
                        }
                        0x0 -> {
                            if (fragOp != 0) {
                                if (fragBuf.size() + payload.size > MAX_FRAME_BYTES) {
                                    close(1009)
                                    return
                                }
                                fragBuf.write(payload)
                                if (fin) {
                                    val data = fragBuf.toByteArray()
                                    val op = fragOp
                                    fragOp = 0
                                    fragBuf.reset()
                                    if (op == 0x1) handleMessage(this, String(data, StandardCharsets.UTF_8))
                                }
                            }
                        }
                    }
                }
            } catch (_: EOFException) {
                // peer disconnected cleanly
            } catch (_: IOException) {
                // network interrupted
            } finally {
                terminate()
            }
        }
    }
}
