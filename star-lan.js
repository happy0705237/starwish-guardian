'use strict';
// 《心动双人行Ⅱ · 星愿守护战》面对面双机局域网联机引擎 + 手机双手横屏触控器
(() => {
  const { stages, items, comboFor, Battle } = StarBattle;
  const { pets } = StarSave;
  const { icon, btn, row, people, pad } = StarMenus;

  const SESSION_KEY = 'starwish.lan.session';
  const SNAP_INTERVAL = 1 / 30;
  const INPUT_KEEPALIVE_MS = 66;
  const PEER_STALE_MS = 1200;
  const R = v => Math.round((v || 0) * 10) / 10;

  let ui = null; // bridge from star-ui.js
  let ws = null;
  let wsConnecting = false;
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let pingTimer = null;
  let manualLeave = false;

  const state = {
    mode: 'idle', // 'idle' | 'host' | 'guest'
    room: '',
    token: '',
    peerOnline: false,
    pingMs: null,
    hosts: [],
    port: Number(location.port) || 8765,
    hostIndex: 0,
    hostRole: 0, // 0 = 媛媛, 1 = dandan
    peerProfile: null,
    selectedStage: 0,
    selectedHard: false,
    lobbyTab: 'stage', // 'stage' | 'trial' | 'night'
    trialSet: 'classic',
    showQr: false,
    pendingRoom: '',
    waitingPeer: false,
    manualHands: null, // null = auto (on for Android/expanded/LAN), true = force on, false = force classic
    rotateDismissed: false,
    safariTipDismissed: false,
  };

  // Host runtime state
  let snapAcc = 0;
  let snapSeq = 0;
  let pendingEvents = [];
  let lastGuestInputAt = 0;
  let lastResultPayload = null;
  let guestInput = { dir: 0, hold: false };
  let guestPulseSeen = [0, 0, 0, 0, 0, 0]; // jump, attack, skill, dash, hug, atkRel
  let guestPulseQueue = { jump: false, attack: false, skill: false, dash: false, hug: false };

  // Guest runtime state
  let localInput = { dir: 0, hold: false };
  let localPulses = [0, 0, 0, 0, 0, 0];
  let inputSeq = 0;
  let lastInputSentAt = 0;
  let lastInputSig = '';
  let mirror = null;
  let mirrorCtx = null;
  let prevSnap = null;
  let currSnap = null;
  let snapRecvAt = 0;
  let lastSnapSeq = 0;

  // Hands UI runtime state
  let stickPointerId = null;
  let stickDir = 0;
  let stickRectCache = null;
  const actPointers = new Map(); // pointerId -> action
  const actDownCounts = { attack: 0, jump: 0, dash: 0, skill: 0, hug: 0 };
  let lastSkillIcon = '';
  let handsEls = null;
  let handsPrev = null;

  const isSupported = () => location.protocol === 'http:' || location.protocol === 'https:' || !!window.StarAndroid;
  const isInRoom = () => state.mode !== 'idle' && !!state.room;
  const isHost = () => state.mode === 'host';
  const isGuest = () => state.mode === 'guest';
  const isActiveBattle = () => isInRoom() && ui?.getState().scene === 'fight';
  const isHostActive = () => isHost() && ui?.getState().scene === 'fight';
  const isGuestActive = () => isGuest() && ui?.getState().scene === 'fight';
  const myRole = () => (state.mode === 'host' ? state.hostRole : 1 - state.hostRole);
  const peerRole = () => 1 - myRole();

  function saveSession() {
    try {
      if (state.room && state.token && state.mode !== 'idle') {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          room: state.room, token: state.token, mode: state.mode, hostRole: state.hostRole,
        }));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {}
  }

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch {}
  }

  function wsUrl() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + location.host + '/ws';
  }

  async function fetchLanInfo() {
    if (window.StarAndroid?.getLanInfo) {
      try {
        const parsed = JSON.parse(window.StarAndroid.getLanInfo());
        if (parsed?.hosts?.length) {
          state.port = parsed.port || state.port;
          state.hosts = parsed.hosts;
          if (state.hostIndex >= state.hosts.length) state.hostIndex = 0;
          return;
        }
      } catch {}
    }
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      try {
        const res = await fetch('/api/lan', { cache: 'no-store' });
        if (res.ok) {
          const parsed = await res.json();
          if (parsed?.hosts?.length) {
            state.port = parsed.port || state.port;
            state.hosts = parsed.hosts;
            if (state.hostIndex >= state.hosts.length) state.hostIndex = 0;
            return;
          }
        }
      } catch {}
    }
    state.hosts = [{ ip: location.hostname || '127.0.0.1', label: '本机地址', preferred: true }];
    state.hostIndex = 0;
  }

  function currentHost() {
    if (!state.hosts.length) return { ip: location.hostname || '127.0.0.1', label: '本机地址' };
    return state.hosts[state.hostIndex % state.hosts.length];
  }

  function roomUrl() {
    const h = currentHost();
    const portPart = state.port && state.port !== 80 ? ':' + state.port : '';
    return 'http://' + h.ip + portPart + '/?room=' + state.room;
  }

  function myProfile() {
    const save = ui.save;
    const d = save.d;
    const role = myRole();
    const kit = (d.gear[role] || ['wand', 'scarf', 'meteor']).slice();
    const ranks = {};
    for (const id of kit) if (d.ranks[id]) ranks[id] = d.ranks[id];
    return {
      kit,
      ranks,
      rune: d.runeEquip[role],
      bestiaryMastery: save.options().bestiaryMastery,
      outfit: d.outfits[role] ?? null,
      autoAttack: !!d.autoAttack,
      level: save.rank.level,
      enhanced: save.done >= 5,
      done: save.done,
      eclipseDone: save.eclipseDone,
    };
  }

  function sendRaw(obj) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try { ws.send(JSON.stringify(obj)); return true; } catch { return false; }
  }

  function sendRelay(data) {
    if (!isInRoom()) return false;
    return sendRaw({ t: 'relay', data });
  }

  function syncLobbyMeta() {
    if (!isInRoom()) return;
    const payload = {
      k: 'hello',
      profile: myProfile(),
    };
    if (isHost()) {
      payload.contracts = ui.save.options().contracts;
      payload.hostRole = state.hostRole;
      payload.selectedStage = state.selectedStage;
      payload.selectedHard = state.selectedHard;
      payload.lobbyTab = state.lobbyTab;
      payload.trialSet = state.trialSet;
    }
    sendRelay(payload);
  }

  function updateHeaderBadge() {
    const btnEl = document.getElementById('s-lan');
    if (btnEl) {
      btnEl.classList.toggle('connected', isInRoom() && ws?.readyState === WebSocket.OPEN);
      btnEl.classList.toggle('reconnecting', isInRoom() && (!ws || ws.readyState !== WebSocket.OPEN));
      const label = btnEl.querySelector('span');
      if (label) {
        if (isInRoom()) label.textContent = state.room + (state.peerOnline ? '·双机' : '·待人');
        else label.textContent = '联机';
      }
    }
    const pingEl = document.getElementById('lan-ping');
    if (pingEl) {
      const showPing = isInRoom();
      pingEl.hidden = !showPing;
      if (showPing) {
        const who = people[myRole()];
        const ms = state.pingMs != null ? state.pingMs + 'ms' : '--';
        pingEl.textContent = who + ' · 房 ' + state.room + ' · ' + (state.peerOnline ? ms : '重连中');
      }
    }
    const waitEl = document.getElementById('lan-wait');
    if (waitEl) {
      const showWait = isActiveBattle() && state.waitingPeer;
      waitEl.hidden = !showWait;
      if (showWait) {
        const strong = waitEl.querySelector('strong');
        if (strong) strong.textContent = isHost() ? '等待搭档重连…' : '正在重新连接房主…';
      }
    }
    updateHandsMode();
  }

  function isRealMobileUA() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod|Android|Mobile/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
      !!window.StarAndroid;
  }

  function isTouchOrCompact() {
    return (window.matchMedia && (matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 1024px)').matches)) ||
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || !!window.StarAndroid;
  }

  function shouldUseHandsUI() {
    if (!ui) return false;
    const { scene } = ui.getState();
    if (scene !== 'fight') return false;
    if (isInRoom()) return true;
    if (!ui.save.d.solo) return false;
    if (state.manualHands === false) return false;
    if (state.manualHands === true) return true;
    if (isRealMobileUA()) return true;
    if (document.body.classList.contains('expanded') && isTouchOrCompact()) return true;
    return false;
  }

  function syncVisualViewport() {
    const vv = window.visualViewport;
    const w = Math.max(240, Math.round(vv ? vv.width : window.innerWidth));
    const h = Math.max(200, Math.round(vv ? vv.height : window.innerHeight));
    const docEl = document.documentElement;
    docEl.style.setProperty('--vvw', w + 'px');
    docEl.style.setProperty('--vvh', h + 'px');
    stickRectCache = null;

    const landscape = w > h;
    const lockActive = !!ui && (
      shouldUseHandsUI() ||
      (isInRoom() && ui.getState().scene === 'fight') ||
      (isRealMobileUA() && landscape)
    );
    docEl.classList.toggle('mobile-lock', lockActive);

    if (lockActive) {
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        try { window.scrollTo(0, 0); } catch {}
      }
      // 如果 iOS Safari 在旋转或误触后残留缩放比例 > 1，通过重置 viewport meta 立即拉回 1.0
      if (vv && vv.scale > 1.02) {
        const meta = document.querySelector('meta[name="viewport"]');
        if (meta) {
          const base = 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
          if (meta.getAttribute('content') !== base) meta.setAttribute('content', base);
          else {
            meta.setAttribute('content', base + ' ');
            meta.setAttribute('content', base);
          }
        }
      }
    }
  }

  let viewportLockInstalled = false;
  function installMobileViewportLock() {
    if (viewportLockInstalled) return;
    viewportLockInstalled = true;

    const isEditable = el => !!(el && el.closest && el.closest('input, textarea, [contenteditable="true"]'));
    const isSelectable = el => !!(el && el.closest && el.closest('input, textarea, .lan-url, [contenteditable="true"]'));
    const inDialog = el => !!(el && el.closest && el.closest('#s-dialog') && !document.querySelector('.s-mask')?.hidden);
    const inGamePads = el => !!(el && el.closest && el.closest('#lan-pads, #s-pads'));

    // 1. 屏蔽 iOS Safari 双指捏合/旋转手势（彻底杜绝页面放大）
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(ev, e => {
        if (isTouchOrCompact()) e.preventDefault();
      }, { passive: false });
    }

    // 2. 拦截多指捏合与游戏触控区默认行为（保留所有 pointerdown/pointermove/pointerup 零延迟响应）
    document.addEventListener('touchstart', e => {
      if (!isTouchOrCompact()) return;
      if (e.touches.length > 1 && !isEditable(e.target)) {
        e.preventDefault();
        return;
      }
      if (inGamePads(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });

    // 3. 锁定战斗/横屏下页面滑动与橡皮筋回弹（弹窗内部仍允许单指上下滚动）
    document.addEventListener('touchmove', e => {
      if (!isTouchOrCompact()) return;
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (inDialog(e.target)) return;
      if (document.documentElement.classList.contains('mobile-lock') || inGamePads(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });

    // 4. 阻止快速双击背景/画布触发 iOS Safari 双击放大（不影响普通按钮点击）
    let lastTouchEndAt = 0;
    document.addEventListener('touchend', e => {
      if (!isTouchOrCompact()) return;
      const now = performance.now();
      const interactive = e.target?.closest?.('button, a, input, textarea, [data-cmd]');
      if (!interactive && now - lastTouchEndAt < 340) {
        e.preventDefault();
      }
      lastTouchEndAt = now;
    }, { passive: false });

    // 5. 阻止长按弹出菜单与误选文字（保留房间号输入框与联机链接可选可复制）
    document.addEventListener('dblclick', e => {
      if (isTouchOrCompact() && !isEditable(e.target)) e.preventDefault();
    }, { passive: false });
    document.addEventListener('contextmenu', e => {
      if (isTouchOrCompact() && !isSelectable(e.target)) e.preventDefault();
    });
    document.addEventListener('selectstart', e => {
      if (isTouchOrCompact() && !isSelectable(e.target)) e.preventDefault();
    });

    // 6. 监听 visualViewport 与输入框收起，实时锁定可见区域并防偏移
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncVisualViewport);
      window.visualViewport.addEventListener('scroll', syncVisualViewport);
    }
    window.addEventListener('focusout', () => {
      if (isTouchOrCompact()) setTimeout(syncVisualViewport, 80);
    });
    syncVisualViewport();
  }

  function updateHandsMode() {
    if (!ui) return;
    const root = ui.root;
    const active = shouldUseHandsUI();
    root.classList.toggle('hands-ui', active);
    root.classList.toggle('lan-play', isInRoom());
    document.body.classList.toggle('lan-active', isInRoom() && ui.getState().scene === 'fight');
    document.body.classList.toggle('mobile-hands', active);
    const pads = document.getElementById('lan-pads');
    if (pads) pads.hidden = !active;
    syncVisualViewport();
    updateRotateAndSafariTips();
  }

  function updateRotateAndSafariTips() {
    const rotate = document.getElementById('lan-rotate');
    if (rotate) {
      const portrait = window.innerHeight > window.innerWidth;
      const inLanOrHands = isInRoom() || shouldUseHandsUI();
      const showRotate = !state.rotateDismissed && portrait && isTouchOrCompact() && inLanOrHands && window.innerWidth <= 620;
      rotate.hidden = !showRotate;
    }
    const tip = document.getElementById('safari-tip');
    if (tip) {
      const ua = navigator.userAgent || '';
      const isIOS = /iPhone|iPad|iPod/i.test(ua);
      const isSafari = isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
      const standalone = !!window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
      const inFight = ui?.getState()?.scene === 'fight';
      tip.hidden = state.safariTipDismissed || !isSafari || standalone || inFight || location.protocol !== 'http:';
    }
  }

  function stopPing() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
  }

  function startPing() {
    stopPing();
    pingTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        sendRaw({ t: 'ping', ts: Math.round(performance.now()) });
      }
    }, 2500);
  }

  function closeSocket(silent = false) {
    stopPing();
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    if (ws) {
      const s = ws;
      ws = null;
      s.onopen = s.onmessage = s.onclose = s.onerror = null;
      try { if (!silent && s.readyState === WebSocket.OPEN) s.send(JSON.stringify({ t: 'leave' })); } catch {}
      try { s.close(); } catch {}
    }
    wsConnecting = false;
  }

  function connectWs(onOpenAction) {
    if (!isSupported()) {
      ui.toast('当前为离线单文件，请使用安卓房主 App 或局域网服务');
      return;
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      onOpenAction?.();
      return;
    }
    if (wsConnecting) return;
    closeSocket(true);
    wsConnecting = true;
    try {
      ws = new WebSocket(wsUrl());
    } catch (e) {
      wsConnecting = false;
      ui.toast('无法建立局域网连接');
      return;
    }
    ws.onopen = () => {
      wsConnecting = false;
      reconnectAttempt = 0;
      startPing();
      sendRaw({ t: 'ping', ts: Math.round(performance.now()) });
      onOpenAction?.();
      updateHeaderBadge();
    };
    ws.onmessage = ev => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      handleServerMessage(msg);
    };
    ws.onerror = () => {};
    ws.onclose = () => {
      wsConnecting = false;
      stopPing();
      if (!manualLeave && isInRoom()) {
        if (isActiveBattle()) state.waitingPeer = true;
        updateHeaderBadge();
        scheduleReconnect();
      }
    };
  }

  function scheduleReconnect() {
    if (reconnectTimer || manualLeave || !isInRoom()) return;
    const delay = [400, 800, 1200, 1600][Math.min(reconnectAttempt, 3)];
    reconnectAttempt++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (manualLeave || !isInRoom()) return;
      connectWs(() => {
        sendRaw({ t: 'rejoin', room: state.room, token: state.token });
      });
    }, delay);
  }

  function handleServerMessage(msg) {
    switch (msg.t) {
      case 'pong': {
        const rtt = Math.max(1, Math.round(performance.now() - (msg.ts || 0)));
        state.pingMs = state.pingMs == null ? rtt : Math.round(state.pingMs * 0.6 + rtt * 0.4);
        updateHeaderBadge();
        if (ui.getState().menu === 'lan') ui.show('lan', true);
        return;
      }
      case 'created': {
        state.mode = 'host';
        state.room = msg.room;
        state.token = msg.token;
        state.peerOnline = false;
        state.peerProfile = null;
        state.showQr = true;
        state.selectedStage = ui.save.d.selected;
        state.selectedHard = ui.save.d.hard;
        saveSession();
        window.StarAndroid?.startHost?.(state.room);
        updateHeaderBadge();
        fetchLanInfo().then(() => ui.show('lan', true));
        return;
      }
      case 'joined': {
        state.mode = 'guest';
        state.room = msg.room;
        state.token = msg.token;
        state.peerOnline = !!msg.peerOnline;
        state.pendingRoom = '';
        saveSession();
        if (history.replaceState && location.search.includes('room=')) {
          try { history.replaceState(null, '', location.pathname); } catch {}
        }
        syncLobbyMeta();
        updateHeaderBadge();
        ui.toast('已加入房间 ' + state.room);
        ui.show('lan', true);
        return;
      }
      case 'rejoined': {
        state.mode = msg.role;
        state.room = msg.room;
        state.token = msg.token;
        state.peerOnline = !!msg.peerOnline;
        saveSession();
        syncLobbyMeta();
        if (state.mode === 'guest') {
          sendRelay({ k: 'syncReq' });
          state.waitingPeer = !state.peerOnline;
        } else if (state.mode === 'host') {
          state.waitingPeer = isActiveBattle() && !state.peerOnline;
          if (state.peerOnline && isActiveBattle()) resendHostBattleState();
        }
        updateHeaderBadge();
        if (ui.getState().menu === 'lan') ui.show('lan', true);
        return;
      }
      case 'peer': {
        state.peerOnline = !!msg.online;
        if (msg.online) {
          lastGuestInputAt = performance.now();
          state.waitingPeer = false;
          if (isHost()) state.showQr = false;
          syncLobbyMeta();
          if (isHost() && isActiveBattle()) {
            resendHostBattleState();
            ui.toast('搭档已重新连接，继续战斗！');
          } else {
            ui.toast('搭档已加入房间！');
          }
        } else {
          if (msg.left) state.peerProfile = null;
          if (isActiveBattle()) {
            state.waitingPeer = true;
            ui.toast(msg.left ? '搭档已离开房间' : '搭档断线，正在等待重连…');
          } else if (msg.left) {
            ui.toast('搭档已离开房间');
          }
        }
        updateHeaderBadge();
        if (ui.getState().menu === 'lan') ui.show('lan', true);
        return;
      }
      case 'closed': {
        ui.toast('房主已解散房间');
        resetLanState(true);
        if (ui.getState().scene === 'fight') ui.go('map');
        else if (ui.getState().menu === 'lan') ui.hide();
        return;
      }
      case 'error': {
        ui.toast(msg.msg || '联机出错');
        if (msg.code === 'NOT_FOUND' || msg.code === 'INVALID_TOKEN') {
          clearSession();
          if (state.mode !== 'idle') resetLanState(true);
        }
        if (ui.getState().menu === 'lan') ui.show('lan', true);
        return;
      }
      case 'relay': {
        if (msg.data) handleRelay(msg.data);
        return;
      }
    }
  }

  function handleRelay(data) {
    switch (data.k) {
      case 'hello': {
        state.peerProfile = data.profile || null;
        if (isGuest()) {
          state.contracts = Array.isArray(data.contracts) ? data.contracts.filter(id => Object.hasOwn(StarBattle.contracts,id)) : [];
          if (typeof data.hostRole === 'number') state.hostRole = data.hostRole;
          if (typeof data.selectedStage === 'number') state.selectedStage = data.selectedStage;
          if (typeof data.selectedHard === 'boolean') state.selectedHard = data.selectedHard;
          if (data.lobbyTab) state.lobbyTab = data.lobbyTab;
          if (data.trialSet) state.trialSet = data.trialSet;
        }
        if (ui.getState().menu === 'lan') ui.show('lan', true);
        updateHeaderBadge();
        return;
      }
      case 'swapRole': {
        state.hostRole = 1 - state.hostRole;
        saveSession();
        syncLobbyMeta();
        if (ui.getState().menu === 'lan') ui.show('lan', true);
        updateHeaderBadge();
        return;
      }
      case 'syncReq': {
        if (!isHost()) return;
        syncLobbyMeta();
        if (isActiveBattle()) {
          lastGuestInputAt = performance.now();
          state.waitingPeer = false;
          resendHostBattleState();
          updateHeaderBadge();
        }
        return;
      }
      case 'guestStart': {
        if (isHostActive()) ui.beginBattle?.();
        return;
      }
      case 'in': {
        if (!isHost()) return;
        lastGuestInputAt = performance.now();
        if (state.waitingPeer && state.peerOnline) {
          state.waitingPeer = false;
          updateHeaderBadge();
        }
        guestInput.dir = data.dir === -1 ? -1 : data.dir === 1 ? 1 : 0;
        guestInput.hold = !!data.hold;
        const p = data.p || [];
        const names = ['jump', 'attack', 'skill', 'dash', 'hug'];
        for (let i = 0; i < 5; i++) {
          const val = Number(p[i]) || 0;
          if (val > guestPulseSeen[i]) {
            guestPulseQueue[names[i]] = true;
            guestPulseSeen[i] = val;
          } else if (val < guestPulseSeen[i] - 50) {
            // guest refreshed/reset counter
            guestPulseSeen[i] = val;
          }
        }
        return;
      }
      case 'start': {
        if (!isGuest()) return;
        onGuestStart(data.ctx);
        return;
      }
      case 'snap': {
        if (!isGuest()) return;
        onGuestSnap(data.snap);
        return;
      }
      case 'result': {
        if (!isGuest()) return;
        onGuestResult(data.payload);
        return;
      }
      case 'nav': {
        if (!isGuest()) return;
        if (data.to === 'map') {
          mirror = null;
          ui.go('map');
          if (data.openLobby) ui.show('lan');
        }
        return;
      }
    }
  }

  function resetLanState(silent = false) {
    manualLeave = true;
    closeSocket(silent);
    clearSession();
    window.StarAndroid?.stopHost?.();
    state.mode = 'idle';
    state.room = '';
    state.token = '';
    state.peerOnline = false;
    state.peerProfile = null;
    state.pingMs = null;
    state.showQr = false;
    state.waitingPeer = false;
    mirror = null;
    mirrorCtx = null;
    prevSnap = currSnap = null;
    lastResultPayload = null;
    pendingEvents = [];
    guestInput = { dir: 0, hold: false };
    guestPulseSeen = [0, 0, 0, 0, 0, 0];
    guestPulseQueue = { jump: false, attack: false, skill: false, dash: false, hug: false };
    localInput = { dir: 0, hold: false };
    localPulses = [0, 0, 0, 0, 0, 0];
    updateHeaderBadge();
  }

  // ================ Host authoritative battle helpers ================
  function mergeOptions(baseOpts) {
    const hostP = myProfile();
    const guestP = state.peerProfile || {
      kit: ['wand', 'feather', 'bloom'], ranks: {}, outfit: null, autoAttack: false, level: 1, enhanced: false,
    };
    const hr = state.hostRole;
    const gr = 1 - hr;
    const gear = [null, null];
    const outfits = [null, null];
    const autoByHero = [false, false];
    gear[hr] = hostP.kit.slice();
    gear[gr] = guestP.kit.slice();
    outfits[hr] = hostP.outfit;
    outfits[gr] = guestP.outfit;
    const profiles = hr ? [guestP, hostP] : [hostP, guestP];
    autoByHero[hr] = !!hostP.autoAttack;
    autoByHero[gr] = !!guestP.autoAttack;
    return {
      ...baseOpts,
      heroProfiles: profiles.map(p => ({level:p.level,ranks:p.ranks})),
      runes: profiles.map(p => Object.hasOwn(StarBattle.runes,p.rune) ? p.rune : null),
      bestiaryMastery: hostP.bestiaryMastery,
      solo: false,
      gear,
      outfits,
      autoByHero,
      enhanced: baseOpts.enhanced || !!guestP.enhanced,
      _guestProfile: guestP,
      _guestRole: gr,
    };
  }

  function applyPeerHeroStats(game) {
    if (!isHost() || !game) return;
    const gr = 1 - state.hostRole;
    const gp = state.peerProfile;
    if (!gp || !game.team?.[gr]) return;
    const h = game.team[gr];
    const kit = h.kit;
    // 与本地共用配装公式，保留上一航段的剩余生命和祝福。
    const gifts=game.trial?.blessings||[], r=game.talents||{};
    const stats=StarBattle.heroStats(kit,{
      level:gp.level,ranks:gp.ranks,meal:game.meal,rune:h.rune,
      boost:(game.meal==='pie'?1.12:1)*(1+.18*gifts.filter(k=>k==='might').length)*(1+.16*(r.fire||0)),
      cdRate:(game.teamCdRate||game.cdRate)*.8**gifts.filter(k=>k==='haste').length*.82**(r.wing||0)
    });
    stats.max+=2*(r.ember||0)+(game.endless?.upgrades.vitality||0);
    stats.hp=Math.min(stats.max,h.hp);
    Object.assign(h,stats);
  }

  function buildBattleContext(game) {
    return {
      mode: game.endless ? 'night' : game.trial ? 'trial' : 'stage',
      index: game.index,
      hard: !!game.hard,
      hostRole: state.hostRole,
      battleId: game.lanId,
      contracts: game.contracts, runes: game.runes, par: game.level.par,
      chargeNeed: game.chargeNeed, revivesLeft: Number.isFinite(game.revivesLeft)?game.revivesLeft:null,
      gear: game.team.map(h => h.kit.slice()),
      outfits: game.outfits.slice(),
      meal: game.meal || null,
      pet: game.pet ? { ...game.pet } : null,
      talent: game.talent || null,
      retry: !!game.retry,
      started: !!game.started,
      rescueTime: game.rescueTime,
      dashRate: game.dashRate,
      holdRate: game.holdRate,
      trialMeta: game.trial ? {
        set: game.trial.set,
        bosses: game.trial.bosses.slice(),
        times: game.trial.times.slice(),
        blessings: game.trial.blessings.slice(),
        total: game.trial.total,
      } : null,
      nightMeta: game.endless ? {
        seed: game.endless.seed,
        segment: game.endless.segment,
        climate: game.chart.climate,
        chief: game.chart.chief,
        talents: { ...game.endless.talents },
        total: game.endless.total,
        coins: game.endless.coins,
      } : null,
    };
  }

  function onHostBattlePrepared(game) {
    if (!isHost()) return;
    game.lanId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    applyPeerHeroStats(game);
    snapAcc = 0;
    snapSeq = 0;
    pendingEvents = [];
    lastResultPayload = null;
    lastGuestInputAt = performance.now();
    guestInput = { dir: 0, hold: false };
    guestPulseQueue = { jump: false, attack: false, skill: false, dash: false, hug: false };
    state.waitingPeer = !state.peerOnline;
    sendRelay({ k: 'start', ctx: buildBattleContext(game) });
    sendRelay({ k: 'snap', snap: serializeSnap(game) });
    updateHeaderBadge();
  }

  function resendHostBattleState() {
    const { game } = ui.getState();
    if (!game) return;
    sendRelay({ k: 'start', ctx: buildBattleContext(game) });
    sendRelay({ k: 'snap', snap: serializeSnap(game) });
    if (lastResultPayload) {
      sendRelay({ k: 'result', payload: lastResultPayload });
    }
  }

  function serializeEventPayload(type, p) {
    if (p == null || typeof p !== 'object') return p;
    const out = {};
    if (typeof p.x === 'number') out.x = R(p.x);
    if (typeof p.y === 'number') out.y = R(p.y);
    if (typeof p.id === 'number') out.id = p.id;
    if (p.boss) out.boss = true;
    if (p.kit) out.kit = true;
    if (p.grace) out.grace = true;
    if (p.nightWard) out.nightWard = true;
    if (type === 'passage') { out.rift = !!p.rift; out.total = p.total; }
    if (type === 'arc') { out.face = p.face; out.step = p.step; out.r = R(p.r); out.hit = !!p.hit; }
    if (type === 'ray') { out.dx = R(p.dx); out.dy = R(p.dy); out.length = R(p.length); out.id = p.id; out.perfect = !!p.perfect; }
    if (type === 'bond') {
      out.combo = p.combo; out.frost = !!p.frost; out.winter = !!p.winter;
      out.echo = !!p.echo; out.flower = !!p.flower; out.rewind = !!p.rewind;
    }
    if (type === 'burst') {
      out.type = p.type; out.w = p.w; out.x = R(p.x);
      if (p.xs) out.xs = p.xs.map(R);
    }
    return out;
  }

  function recordEvent(type, p, n, source) {
    if (!isHostActive()) return;
    if (pendingEvents.length > 48) return;
    pendingEvents.push({
      type,
      p: serializeEventPayload(type, p),
      n: typeof n === 'number' ? R(n) : n,
      source: typeof source === 'string' ? source : undefined,
    });
  }

  function serializeAction(a) {
    if (!a) return null;
    const out = {
      type: a.type,
      label: a.label,
      duration: R(a.duration),
      left: R(a.left),
      x: R(a.x),
      y: R(a.y),
      dir: a.dir,
    };
    if (a.run) out.run = R(a.run);
    if (a.w) out.w = R(a.w);
    if (a.xs) out.xs = a.xs.map(R);
    if (a.n) out.n = a.n;
    if (a.spread) out.spread = R(a.spread);
    if (a.custom) out.custom = true;
    if (a.illusion) out.illusion = true;
    if (a.lines) out.lines = a.lines.map(([u, v]) => [{ x: R(u.x), y: R(u.y) }, { x: R(v.x), y: R(v.y) }]);
    if (a.images) out.images = a.images.map(p => ({ x: R(p.x), y: R(p.y), real: !!p.real }));
    if (a.feathers) out.feathers = a.feathers.map(p => ({ x: R(p.x), y: R(p.y) }));
    return out;
  }

  function serializeSnap(g) {
    const events = pendingEvents;
    pendingEvents = [];
    return {
      seq: ++snapSeq,
      t: R(g.time),
      index: g.index,
      hard: !!g.hard,
      act: g.act || 0,
      actName: g.scene?.name || g.level.title,
      traits: g.scene?.traits ? g.scene.traits.slice() : [],
      elapsed: R(g.elapsed),
      started: !!g.started,
      result: g.result || '',
      freeze: R(g.freeze),
      charge: g.charge, chargeNeed: g.chargeNeed, revivesLeft: Number.isFinite(g.revivesLeft)?g.revivesLeft:null,
      currentRescueTime: g.currentRescueTime,
      hug: R(g.hug),
      gate: !!g.gate,
      fog: !!g.fog,
      gust: R(g.gust),
      fountain: R(g.fountain),
      padTime: R(g.padTime),
      barrier: g.barrier || '',
      petPulse: R(g.petPulse),
      round: g.endless ? g.round : 0,
      bossKind: g.level.boss || '',
      objective: g.endless ? '' : g.objective(),
      bento: !!g.bento,
      linked: !!g.linked,
      near: !!g.near,
      shift: g.shift ? { left: R(g.shift.left), total: R(g.shift.total), rift: !!g.shift.rift } : null,
      aura: g.aura ? { x: R(g.aura.x), y: R(g.aura.y), r: g.aura.r, left: R(g.aura.left) } : null,
      pickup: g.pickup ? { x: R(g.pickup.x), y: R(g.pickup.y) } : null,
      lamp: g.lamp ? { x: R(g.lamp.x), y: R(g.lamp.y), hp: g.lamp.hp, left: R(g.lamp.left) } : null,
      prison: g.prison ? { id: g.prison.h.id, left: R(g.prison.left) } : null,
      lantern: g.lantern ? { x: R(g.lantern.x), y: R(g.lantern.y) } : null,
      shower: g.shower ? { x: R(g.shower.x), left: R(g.shower.left) } : null,
      platforms: g.platforms.map(p => ({
        x: R(p.x), y: R(p.y), w: p.w, k: p.k,
        off: !!p.off, blink: !!p.blink, expire: R(p.expire),
      })),
      nodes: g.nodes.map(o => ({ kind: o.kind, x: R(o.x), y: R(o.y), n: o.n || 0, on: !!o.on })),
      seals: g.seals.map(s => ({ x: R(s.x), y: R(s.y), side: s.side })),
      risks: g.risks.map(r => ({
        type: r.type,
        a: { x: R(r.a.x), y: R(r.a.y) },
        b: { x: R(r.b.x), y: R(r.b.y) },
        age: R(r.age), life: R(r.life), width: r.width, damage:r.damage,
        travel: !!r.travel,
        head: r.head ? { x: R(r.head.x), y: R(r.head.y) } : null,
        mover: !!r.mover,
        ghost: r.ghost || '',
      })),
      team: g.team.map(h => ({
        id: h.id, x: R(h.x), y: R(h.y), vx: R(h.vx), vy: R(h.vy),
        dir: h.dir, ground: !!h.ground, hp: h.hp, max: h.max,
        wardHit: h.wardHit, rune: h.rune, kit: h.kit.slice(), cd: R(h.cd), dash: R(h.dash), dashCD: R(h.dashCD),
        dashDir: h.dashDir, airDash: !!h.airDash, follow: R(h.follow),
        wind: R(h.wind), spin: R(h.spin), string: R(h.string), taut: h.taut || 0,
        anchor: h.anchor ? { x: R(h.anchor.x), y: R(h.anchor.y) } : null,
        gold: !!h.gold, inv: R(h.inv), shield: R(h.shield),
        mirror: R(h.mirror), flowerMirror: R(h.flowerMirror),
        attack: R(h.attack), cast: R(h.cast), rescue: R(h.rescue),
        slam: !!h.slam,
        bells: h.bells.map(b => ({ x: R(b.x), y: R(b.y) })),
      })),
      enemies: g.enemies.map(e => ({
        kind: e.kind, boss: !!e.boss, k: e.k,
        x: R(e.x), y: R(e.y), dir: e.dir, age: R(e.age),
        hp: e.hp, max: e.max, flash: R(e.flash), stun: R(e.stun),
        rage: !!e.rage, stagger: R(e.stagger), limit: e.limit,
        weak: R(e.weak), action: serializeAction(e.action),
      })),
      bullets: g.bullets.map(b => ({
        type: b.type, id: b.id, x: R(b.x), y: R(b.y), vx: R(b.vx), vy: R(b.vy),
        age: R(b.age), damage: R(b.damage), back: !!b.back, gold: !!b.gold,
        catchable: !!b.catchable, slide: !!b.slide, comet: !!b.comet,
        note: b.note || 0, ice: !!b.ice, scar: !!b.scar, otter: !!b.otter,
        bubble: !!b.bubble, chain: !!b.chain,
      })),
      attacks: g.attacks.map(a => ({
        type: a.type, kind: a.kind, x: R(a.x), y: R(a.y), vx: R(a.vx), vy: R(a.vy),
        damage: a.damage, bubble: !!a.bubble, chain: !!a.chain,
        fireFan: !!a.fireFan, feather: !!a.feather, petal: !!a.petal,
      })),
      events,
    };
  }

  function hostKeys(localKey, localBond) {
    const hr = state.hostRole;
    const gr = 1 - hr;
    const gKey = {
      dir: guestInput.dir,
      jump: guestPulseQueue.jump,
      attack: guestPulseQueue.attack,
      attackHold: guestInput.hold,
      dash: guestPulseQueue.dash,
      skill: guestPulseQueue.skill,
    };
    const gBond = guestPulseQueue.hug;
    guestPulseQueue.jump = guestPulseQueue.attack = guestPulseQueue.dash = guestPulseQueue.skill = guestPulseQueue.hug = false;
    const pair = [{}, {}];
    pair[hr] = localKey;
    pair[gr] = gKey;
    return [pair, !!(localBond || gBond)];
  }

  function hostTick(dt, game) {
    if (!isHostActive() || !game) return;
    if (game.started && !game.result) {
      const now = performance.now();
      const stale = !state.peerOnline || (now - lastGuestInputAt > PEER_STALE_MS);
      if (stale !== state.waitingPeer) {
        state.waitingPeer = stale;
        updateHeaderBadge();
      }
    }
    snapAcc += dt;
    if (snapAcc >= SNAP_INTERVAL || pendingEvents.length > 0) {
      if (snapAcc >= SNAP_INTERVAL) snapAcc %= SNAP_INTERVAL;
      sendRelay({ k: 'snap', snap: serializeSnap(game) });
    }
  }

  function onHostFinish(game) {
    if (!isHost()) return;
    const payload = {
      mode: game.endless ? 'night' : game.trial ? 'trial' : 'stage',
      result: game.result,
      index: game.index,
      hard: !!game.hard,
      starsWon: game.starsWon,
      time: game.time,
      downs: game.downs,
      hits: game.hits,
      meal: game.meal || null,
      report: JSON.parse(JSON.stringify(game.report)),
      teamHp: game.team.map(h => h.hp),
      teamMax: game.team.map(h => h.max),
      charge: game.charge,
      lampHp: game.lamp ? game.lamp.hp : 12, battleId: game.lanId,
      grade:game.grade||null, heat:game.heat, coresEarned:game.coresEarned||0,
      dustEarned:game.dustEarned||0, sealsEarned:game.sealsEarned||0, trialTier:game.trialTier||0,
      consolation:game.consolation||null, lossRatio:game.lossRatio, boss:game.level.boss||null,
      trial: game.trial ? {
        set: game.trial.set,
        bosses: game.trial.bosses.slice(),
        times: game.trial.times.slice(),
        blessings: game.trial.blessings.slice(),
        total: game.trial.total,
        downs: game.trial.downs,
        hits: game.trial.hits,
        complete: game.trial.complete,
      } : null,
      night: game.endless ? {
        seed: game.endless.seed,
        segment: game.endless.segment,
        round: game.round,
        cleared: game.endless.cleared,
        total: game.endless.total,
        hugs: game.endless.hugs,
        coins: game.endless.coins,
        gold: game.gold || 0,
        finished: game.endless.finished,
        choices: game.endless.choices.slice(),
        talents: { ...game.endless.talents },
      } : null,
    };
    lastResultPayload = payload;
    // flush final snapshot first so guest sees the winning/losing frame & events
    sendRelay({ k: 'snap', snap: serializeSnap(game) });
    sendRelay({ k: 'result', payload });
  }

  // ================ Guest mirror state & interpolation ================
  function createMirror(ctx) {
    const base = StarBattle.levelAt(ctx.index, ctx.hard);
    const level = ctx.mode === 'night'
      ? { ...base, boss: null, tip: StarNight.weather[ctx.nightMeta.climate][1] }
      : base;
    const m = {
      isMirror: true, lanId:ctx.battleId, contracts:ctx.contracts||[], runes:ctx.runes||[],
      chargeNeed:ctx.chargeNeed||100, revivesLeft:ctx.revivesLeft??Infinity, currentRescueTime:ctx.rescueTime,
      index: ctx.index,
      hard: ctx.hard,
      solo: false,
      level:{...level,par:ctx.par||level.par},
      act: 0,
      scene: { name: level.acts?.[0]?.name || level.title, traits: level.acts?.[0]?.traits || [] },
      elapsed: 0,
      time: 0,
      started: !!ctx.started,
      result: '',
      freeze: 0,
      charge: 0,
      hug: 0,
      gate: false,
      fog: false,
      gust: 0,
      fountain: 0,
      padTime: 0,
      barrier: '',
      petPulse: 0,
      retry: !!ctx.retry,
      meal: ctx.meal,
      bento: ctx.meal === 'bento',
      pet: ctx.pet,
      talent: ctx.talent,
      outfits: ctx.outfits.slice(),
      combo: comboFor(ctx.gear),
      rescueTime: ctx.rescueTime || 1.2,
      dashRate: ctx.dashRate || 1,
      holdRate: ctx.holdRate || 1,
      linked: false,
      near: true,
      shift: null,
      aura: null,
      pickup: null,
      lamp: null,
      prison: null,
      lantern: null,
      shower: null,
      platforms: level.plats.map(([x, y, w], k) => ({ x, y, w, k })),
      nodes: [],
      seals: [],
      risks: [],
      bullets: [],
      attacks: [],
      enemies: [],
      team: ctx.gear.map((kit, id) => ({
        id, x: 68 + id * 56, y: 300, vx: 0, vy: 0, dir: 1, ground: true,
        hp: 7, max: 7, kit: kit.slice(), cd: 0, dash: 0, dashCD: 0, dashDir: 1,
        airDash: false, follow: 0, wind: 0, spin: 0, string: 0, taut: 0, anchor: null,
        gold: false, inv: 0, shield: 0, mirror: 0, flowerMirror: 0, attack: 0, cast: 0,
        rescue: 0, slam: false, bells: [],
      })),
      _objective: '',
      round: ctx.nightMeta ? ctx.nightMeta.segment * 2 + 1 : 0,
      chart: ctx.nightMeta ? { climate: ctx.nightMeta.climate, chief: ctx.nightMeta.chief } : null,
      trial: ctx.trialMeta ? { ...ctx.trialMeta, options: { hard: ctx.hard, solo: false } } : null,
      endless: ctx.nightMeta ? { ...ctx.nightMeta, choices: [], finished: false, cleared: 0, hugs: 0 } : null,
      has(k) { return this.scene?.traits?.includes(k); },
      objective() { return this._objective; },
      get living() { return this.team.filter(h => h.hp > 0); },
      strings(h) {
        const [a, b] = this.team.map(p => ({ x: p.x, y: p.y - 19 }));
        return h.anchor ? [[a, b], [a, h.anchor], [b, h.anchor]] : [[a, b]];
      },
      aimArrow: Battle.prototype.aimArrow,
    };
    return m;
  }

  function onGuestStart(ctx) {
    // Carry this guest's own awards across segments, including a mid-segment reconnect.
    let coins = 0;
    if (ctx.nightMeta?.segment > 0) {
      let previous = mirror?.endless;
      if (!previous) {
        try { previous = JSON.parse(sessionStorage.getItem('starwish.lan.paid'))?.result?.endless; } catch {}
      }
      if (previous?.seed === ctx.nightMeta.seed &&
          (previous.segment + 1 === ctx.nightMeta.segment || mirror?.lanId === ctx.battleId)) {
        coins = previous.coins;
      }
    }
    mirrorCtx = ctx;
    state.hostRole = ctx.hostRole;
    state.waitingPeer = false;
    prevSnap = currSnap = null;
    lastSnapSeq = 0;
    mirror = createMirror(ctx);
    if (mirror.endless) mirror.endless.coins = coins;
    ui.enterGuestBattle(mirror, ctx);
    sendGuestInput(true);
    updateHeaderBadge();
  }

  function onGuestSnap(snap) {
    if (!mirror || !snap) return;
    if (snap.seq <= lastSnapSeq && Math.abs(lastSnapSeq - snap.seq) < 60) return;
    lastSnapSeq = snap.seq;

    const actChanged = currSnap && (currSnap.act !== snap.act || !!currSnap.shift !== !!snap.shift);
    prevSnap = actChanged ? snap : (currSnap || snap);
    currSnap = snap;
    snapRecvAt = performance.now();

    if (snap.started && !mirror.started) {
      const intro = document.getElementById('s-intro');
      if (intro) intro.hidden = true;
    }

    // Apply non-interpolated authoritative fields immediately
    mirror.index = snap.index;
    mirror.hard = snap.hard;
    mirror.act = snap.act;
    mirror.scene = { name: snap.actName, traits: snap.traits };
    mirror.elapsed = snap.elapsed;
    mirror.time = snap.t;
    mirror.started = snap.started;
    mirror.result = snap.result;
    mirror.freeze = snap.freeze;
    mirror.charge = snap.charge;
    mirror.chargeNeed = snap.chargeNeed||100;
    mirror.revivesLeft = snap.revivesLeft??Infinity;
    mirror.currentRescueTime = snap.currentRescueTime||mirror.rescueTime;
    mirror.hug = snap.hug;
    mirror.gate = snap.gate;
    mirror.fog = snap.fog;
    mirror.gust = snap.gust;
    mirror.fountain = snap.fountain;
    mirror.padTime = snap.padTime;
    mirror.barrier = snap.barrier;
    mirror.petPulse = snap.petPulse;
    mirror.bento = snap.bento;
    mirror.linked = snap.linked;
    mirror.near = snap.near;
    mirror._objective = snap.objective;
    if (mirror.endless) {
      mirror.round = snap.round;
      mirror.level.boss = snap.bossKind || null;
    }
    mirror.shift = snap.shift;
    mirror.aura = snap.aura;
    mirror.pickup = snap.pickup;
    mirror.lamp = snap.lamp;
    mirror.lantern = snap.lantern;
    mirror.shower = snap.shower;
    mirror.platforms = snap.platforms;
    mirror.nodes = snap.nodes;
    mirror.seals = snap.seals;
    mirror.risks = snap.risks;
    mirror.bullets = snap.bullets;
    mirror.attacks = snap.attacks;
    mirror.team = snap.team.map(h => ({ ...h, kit: h.kit.slice(), bells: h.bells.map(b => ({ ...b })) }));
    mirror.enemies = snap.enemies.map(e => ({ ...e }));
    mirror.prison = snap.prison ? { h: mirror.team[snap.prison.id], left: snap.prison.left } : null;

    if (snap.events?.length) {
      for (const ev of snap.events) {
        if (ev.type === 'win' || ev.type === 'loss') continue; // handled by result message
        ui.playMirrorEffect(ev.type, ev.p, ev.n, ev.source);
      }
    }
  }

  function guestTick(dt) {
    if (!isGuestActive()) return null;
    const now = performance.now();
    if (now - lastInputSentAt >= INPUT_KEEPALIVE_MS) {
      sendGuestInput(false);
    }
    if (!mirror || !currSnap) return mirror;
    const alpha = Math.min(1, Math.max(0, (now - snapRecvAt) / (SNAP_INTERVAL * 1000)));
    if (prevSnap && prevSnap !== currSnap && !currSnap.shift) {
      for (let i = 0; i < mirror.team.length; i++) {
        const a = prevSnap.team[i], b = currSnap.team[i];
        if (!a || !b) continue;
        // Skip interpolation on teleport/portal jumps
        if (Math.hypot(b.x - a.x, b.y - a.y) < 120) {
          mirror.team[i].x = a.x + (b.x - a.x) * alpha;
          mirror.team[i].y = a.y + (b.y - a.y) * alpha;
        }
      }
      for (const e of mirror.enemies) {
        const a = prevSnap.enemies.find(p => p.k === e.k && p.kind === e.kind);
        const b = currSnap.enemies.find(p => p.k === e.k && p.kind === e.kind);
        if (a && b && Math.hypot(b.x - a.x, b.y - a.y) < 140) {
          e.x = a.x + (b.x - a.x) * alpha;
          e.y = a.y + (b.y - a.y) * alpha;
        }
      }
    }
    return mirror;
  }

  function onGuestResult(payload) {
    if (!mirror || mirror._guestResultApplied || payload.battleId!==mirror.lanId) return;
    // Replaying a final snapshot after reconnect must never pay twice.
    let replay=null;
    try {
      const last=JSON.parse(sessionStorage.getItem('starwish.lan.paid'));
      if(payload.battleId && last?.id===payload.battleId) replay=last.result;
    } catch {}
    mirror._guestResultApplied = true;
    mirror.grade=payload.grade;mirror.heat=payload.heat||0;mirror.lossRatio=payload.lossRatio;
    mirror.result = payload.result;
    mirror.time = payload.time;
    mirror.downs = payload.downs;
    mirror.hits = payload.hits;
    mirror.starsWon = payload.starsWon;
    mirror.report = payload.report;
    mirror.meal = payload.meal;
    if (mirror.lamp) mirror.lamp.hp = payload.lampHp;
    for (let i = 0; i < 2; i++) {
      if (mirror.team[i] && payload.teamHp) {
        mirror.team[i].hp = payload.teamHp[i];
        mirror.team[i].max = payload.teamMax[i];
      }
    }
    mirror.charge = payload.charge ?? mirror.charge;

    // Independent local save for guest
    const save = ui.save;
    if(replay){
      Object.assign(mirror,replay);ui.onGuestBattleFinished(mirror);return;
    }
    const savedHard = save.d.hard, savedSelection=save.d.selected;
    try {
      if (payload.mode === 'stage') {
        save.d.hard = !!payload.hard;
        if (payload.result === 'win') {
          mirror.prize = save.reward(mirror);
        } else {
          save.consolation(mirror);
          save.recordKills(mirror);
          save.write();
        }
      } else if (payload.mode === 'trial' && payload.trial) {
        const t = payload.trial;
        const key = StarTrial.keyFor({ hard: payload.hard, solo: false }) + (t.set === 'classic' ? '' : t.set);
        let record = false;
        let best = save.d.trialBest[key] || 0;
        if (payload.result === 'win' && t.complete && (!best || t.total < best)) {
          record = true;
          best = t.total;
          save.d.trialBest[key] = t.total;
        }
        mirror.trial = { ...t, key, best, record, options: { hard: payload.hard, solo: false } };
        if(t.complete && payload.result==='win')StarTrial.award(save,mirror,mirror.trial);
        save.recordKills(mirror);
        save.write();
      } else if (payload.mode === 'night' && payload.night) {
        const n = payload.night;
        const key = StarTrial.keyFor({ hard: payload.hard, solo: false });
        const ms = Math.round(1000 * n.total);
        const old = save.d.nightBest[key];
        const newRecord = n.cleared > 0 && (!old || old.waves < n.cleared || (old.waves === n.cleared && old.ms > ms));
        if (newRecord) save.d.nightBest[key] = { waves: n.cleared, ms, seed: n.seed };
        mirror.newRecord = newRecord;
        mirror.level.boss=payload.boss;
        mirror.endless = { ...n, coins: mirror.endless.coins };
        StarNight.award(save,mirror,mirror.endless,payload.result==='win');
        save.recordKills(mirror);
        save.write();
      }
    } finally {
      save.d.hard = savedHard;
      if(savedHard!==!!payload.hard||!save.unlocked(save.d.selected))save.d.selected=savedSelection;
      save.write();
    }

    try {
      const result={};
      for(const k of ['trial','endless','prize','consolation','gold','coresEarned','dustEarned','sealsEarned','trialTier','wardUnlocked','newRecord'])result[k]=mirror[k];
      sessionStorage.setItem('starwish.lan.paid',JSON.stringify({id:payload.battleId,result}));
    } catch {}
    ui.playMirrorEffect(payload.result, null, null, null);
    ui.onGuestBattleFinished(mirror);
  }

  // ================ Guest input sender ================
  function sendGuestInput(force = false) {
    if (!isGuestActive()) return;
    const sig = localInput.dir + '|' + (localInput.hold ? 1 : 0) + '|' + localPulses.join(',');
    const now = performance.now();
    if (!force && sig === lastInputSig && now - lastInputSentAt < INPUT_KEEPALIVE_MS) return;
    lastInputSig = sig;
    lastInputSentAt = now;
    sendRelay({
      k: 'in',
      seq: ++inputSeq,
      dir: localInput.dir,
      hold: localInput.hold,
      p: localPulses.slice(),
    });
  }

  function setGuestInputFromKeys(localKey, bond) {
    localInput.dir = localKey.dir || 0;
    localInput.hold = !!localKey.attackHold;
    if (localKey.jump) localPulses[0]++;
    if (localKey.attack) localPulses[1]++;
    if (localKey.skill) localPulses[2]++;
    if (localKey.dash) localPulses[3]++;
    if (bond) localPulses[4]++;
    sendGuestInput(true);
  }

  // ================ Hands UI (Left sliding pad + Right ergonomic fan) ================
  function bindHandsControls() {
    const pads = document.getElementById('lan-pads');
    if (!pads) return;
    const leftZone = pads.querySelector('.lp-left');
    const stick = pads.querySelector('[data-stick]');
    const nub = pads.querySelector('.lp-nub');
    handsEls = {
      pads,
      atkBtn: pads.querySelector('.lp-atk'),
      dashBtn: pads.querySelector('.lp-dash'),
      skillBtn: pads.querySelector('.lp-skill'),
      skillIcon: pads.querySelector('.lp-skill i[data-star]'),
      skillSmall: pads.querySelector('.lp-skill small'),
      bondBtn: pads.querySelector('.lp-bond'),
      bondSmall: pads.querySelector('.lp-bond small'),
    };
    handsPrev = { charge: -1, charged: null, cd: -1, cooling: null, skWait: null, skText: '', bReady: null, bText: '' };

    function applyStick(clientX, isInitial = false) {
      const rect = stickRectCache || stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const maxOffset = Math.max(22, rect.width / 2 - 28);
      const rawDx = clientX - cx;
      const clamped = Math.max(-maxOffset, Math.min(maxOffset, rawDx));
      // 首次落指死区更小，点按左/右半区立刻响应；拖动时防中心微抖
      const dead = rect.width * (isInitial ? 0.05 : 0.08);
      const nextDir = rawDx < -dead ? -1 : rawDx > dead ? 1 : 0;
      nub.style.transform = 'translate3d(' + clamped.toFixed(1) + 'px,0,0)';
      if (stick.dataset.active !== String(nextDir)) stick.dataset.active = String(nextDir);
      if (nextDir !== stickDir) {
        if (stickDir === -1) ui.releaseKey('KeyA', 'stick');
        if (stickDir === 1) ui.releaseKey('KeyD', 'stick');
        stickDir = nextDir;
        if (stickDir === -1) ui.pressKey('KeyA', 'stick');
        if (stickDir === 1) ui.pressKey('KeyD', 'stick');
      }
    }

    function releaseStick() {
      if (stickPointerId == null) return;
      stickPointerId = null;
      stickRectCache = null;
      nub.style.transform = 'translate3d(0,0,0)';
      stick.dataset.active = '0';
      if (stickDir === -1) ui.releaseKey('KeyA', 'stick');
      if (stickDir === 1) ui.releaseKey('KeyD', 'stick');
      stickDir = 0;
    }

    const stickHost = leftZone || stick;
    stickHost.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      e.preventDefault();
      ui.audio.unlock();
      stickPointerId = e.pointerId;
      stickRectCache = stick.getBoundingClientRect();
      try { stickHost.setPointerCapture(e.pointerId); } catch {}
      applyStick(e.clientX, true);
    });
    stickHost.addEventListener('pointermove', e => {
      if (e.pointerId !== stickPointerId) return;
      e.preventDefault();
      applyStick(e.clientX, false);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stickHost.addEventListener(ev, e => {
        if (e.pointerId === stickPointerId) releaseStick();
      });
    }

    const releaseActPointer = pointerId => {
      const rec = actPointers.get(pointerId);
      if (!rec) return;
      actPointers.delete(pointerId);
      actDownCounts[rec.act] = Math.max(0, actDownCounts[rec.act] - 1);
      if (actDownCounts[rec.act] === 0) {
        rec.btnEl.classList.remove('down');
        ui.releaseKey(rec.code, 'hands');
      }
    };

    const actToKey = { attack: 'KeyE', jump: 'KeyW', dash: 'KeyQ', skill: 'KeyS', hug: 'Space' };
    pads.querySelectorAll('[data-lan-act]').forEach(btnEl => {
      const act = btnEl.dataset.lanAct;
      const code = actToKey[act];
      btnEl.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        e.preventDefault();
        ui.audio.unlock();
        try { btnEl.setPointerCapture(e.pointerId); } catch {}
        actPointers.set(e.pointerId, { act, btnEl, code });
        actDownCounts[act]++;
        btnEl.classList.add('down');
        if (actDownCounts[act] === 1) ui.pressKey(code, 'hands');
      });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        btnEl.addEventListener(ev, e => releaseActPointer(e.pointerId));
      }
    });

    // 全局兜底：iOS Safari 多点触控下即使 setPointerCapture 失效或手指滑出按钮，也能可靠松键不卡死
    for (const ev of ['pointerup', 'pointercancel']) {
      window.addEventListener(ev, e => {
        if (e.pointerId === stickPointerId) releaseStick();
        if (actPointers.has(e.pointerId)) releaseActPointer(e.pointerId);
      });
    }
    window.addEventListener('pointermove', e => {
      if (e.pointerId === stickPointerId) {
        e.preventDefault();
        applyStick(e.clientX, false);
      }
    }, { passive: false });

    // Also enhance classic #s-pads left direction buttons with continuous slide switching
    const classicLeft = document.querySelector('#s-pads > div:first-child');
    if (classicLeft) {
      let slideId = null;
      let slideKey = '';
      const slideTo = clientX => {
        const bL = classicLeft.querySelector('[data-push="KeyA"]');
        const bR = classicLeft.querySelector('[data-push="KeyD"]');
        if (!bL || !bR) return;
        const rL = bL.getBoundingClientRect();
        const rR = bR.getBoundingClientRect();
        let next = '';
        if (clientX >= rL.left - 8 && clientX <= rL.right + 4) next = 'KeyA';
        else if (clientX >= rR.left - 4 && clientX <= rR.right + 8) next = 'KeyD';
        if (next !== slideKey) {
          if (slideKey) ui.releaseKey(slideKey, 'classicSlide');
          slideKey = next;
          if (slideKey) ui.pressKey(slideKey, 'classicSlide');
        }
      };
      classicLeft.addEventListener('pointermove', e => {
        if (!e.buttons && e.pointerType === 'mouse') return;
        if (slideId == null) slideId = e.pointerId;
        if (e.pointerId === slideId) slideTo(e.clientX);
      });
      for (const ev of ['pointerup', 'pointercancel']) {
        window.addEventListener(ev, e => {
          if (e.pointerId === slideId) {
            if (slideKey) ui.releaseKey(slideKey, 'classicSlide');
            slideKey = '';
            slideId = null;
          }
        });
      }
    }
  }

  function clearHandsInput() {
    stickPointerId = null;
    stickDir = 0;
    stickRectCache = null;
    const stick = document.querySelector('#lan-pads [data-stick]');
    if (stick) {
      stick.dataset.active = '0';
      const nub = stick.querySelector('.lp-nub');
      if (nub) nub.style.transform = 'translate3d(0,0,0)';
    }
    actPointers.clear();
    for (const k of Object.keys(actDownCounts)) actDownCounts[k] = 0;
    document.querySelectorAll('#lan-pads .down').forEach(el => el.classList.remove('down'));
  }

  function updateHandsHUD(game) {
    if (!shouldUseHandsUI() || !game || !handsEls) return;
    const { pads, atkBtn, dashBtn, skillBtn, skillIcon, skillSmall, bondBtn, bondSmall } = handsEls;
    if (!pads || pads.hidden) return;
    const role = isInRoom() ? myRole() : 0;
    const h = game.team?.[role];
    if (!h) return;

    // 1. Attack charge ring (diff-only to prevent per-frame Skia mask repaint)
    if (atkBtn) {
      const limit = (items[h.kit[0]]?.hold || 0.5) * (game.holdRate || 1);
      const pct = h.wind > 0 ? Math.min(100, Math.round((h.wind / limit) * 100)) : 0;
      if (handsPrev.charge !== pct) {
        handsPrev.charge = pct;
        atkBtn.style.setProperty('--charge', String(pct));
      }
      const charged = pct >= 100;
      if (handsPrev.charged !== charged) {
        handsPrev.charged = charged;
        atkBtn.classList.toggle('charged', charged);
      }
    }

    // 2. Dash cooldown ring (diff-only)
    if (dashBtn) {
      const cdMax = 1.1 * (game.dashRate || 1);
      const readyPct = h.dashCD > 0 ? Math.max(0, Math.round((1 - h.dashCD / cdMax) * 100)) : 100;
      if (handsPrev.cd !== readyPct) {
        handsPrev.cd = readyPct;
        dashBtn.style.setProperty('--cd', String(readyPct));
      }
      const cooling = h.dashCD > 0;
      if (handsPrev.cooling !== cooling) {
        handsPrev.cooling = cooling;
        dashBtn.classList.toggle('cooling', cooling);
      }
    }

    // 3. Skill icon & cooldown (diff-only)
    if (skillBtn) {
      const skillId = h.kit[2] || 'meteor';
      if (skillId !== lastSkillIcon) {
        lastSkillIcon = skillId;
        if (skillIcon) {
          skillIcon.dataset.star = skillId;
          skillIcon.style.backgroundImage = 'url("' + StarIcons.icon(skillId) + '")';
        }
      }
      const blocked = game.barrier && skillId === 'meteor';
      const waiting = !!h.cd || !h.hp || !!blocked;
      if (handsPrev.skWait !== waiting) {
        handsPrev.skWait = waiting;
        skillBtn.classList.toggle('waiting', waiting);
      }
      const txt = !h.hp ? '倒下' : h.cd > 0 ? Math.ceil(h.cd) + 's' : blocked ? '破盾' : '就绪';
      if (skillSmall && handsPrev.skText !== txt) {
        handsPrev.skText = txt;
        skillSmall.textContent = txt;
      }
    }

    // 4. Bond energy & pulse (diff-only)
    if (bondBtn) {
      const ready = game.charge >= game.chargeNeed;
      const exhausted = game.revivesLeft===0 && game.living.length<2;
      if (handsPrev.bReady !== ready) {
        handsPrev.bReady = ready;
        bondBtn.classList.toggle('ready', ready);
      }
      const txt = exhausted && !['phoenix','eclipse'].includes(game.barrier) ? '耗尽' : ready ? (game.near||exhausted ? '拥抱!' : '靠近') : Math.floor(game.charge/game.chargeNeed*100) + '%';
      if (bondSmall && handsPrev.bText !== txt) {
        handsPrev.bText = txt;
        bondSmall.textContent = txt;
      }
    }
  }

  // ================ Dialog UI Builder ================
  function playerSummary(profile) {
    if (!profile) return '等待搭档同步配装…';
    const [w, c, s] = profile.kit || ['wand', 'scarf', 'meteor'];
    const suitName = profile.outfit != null ? '自定义穿搭' : '随场景穿搭';
    return (items[w]?.name || w) + ' · ' + (items[c]?.name || c) + ' · ' + (items[s]?.name || s) +
      ' ｜ Lv.' + (profile.level || 1) + ' · ' + suitName + ' · ' + (StarBattle.runes[profile.rune]?.[0]||'无符文') + (profile.autoAttack ? ' · 自动普攻' : '');
  }

  function buildDialog(save) {
    // 1. Offline file:// fallback
    if (!isSupported()) {
      return {
        title: '面对面双机联机',
        ico: 'bond',
        body:
          '<p class="hint">当前正通过本地离线单文件打开游戏，浏览器无法直接建立局域网房间。</p>' +
          '<p>请通过以下任意一种方式开启面对面联机：</p>' +
          '<p>1. 安卓手机安装「星愿守护战」房主 App，打开后点击「创建房间」，iPhone 用自带相机扫二维码即可免安装直连 Safari。</p>' +
          '<p>2. 在电脑或 Termux 中运行 <code>node lan/server.mjs</code>，再用局域网地址打开即可创建与加入房间。</p>' +
          '<p class="light">离线单文件依然完整支持单人同行、双人同屏、手柄、全部 12 关、试炼与无尽星夜。</p>' +
          row(btn('close', '知道了', 'primary')),
      };
    }

    // 2. Auto-prompted join from QR ?room=XXXX
    if (state.mode === 'idle' && state.pendingRoom) {
      return {
        title: '扫码加入房间',
        ico: 'bond',
        body:
          '<div class="lan-qr-box">' +
          '<p>已识别到面对面联机房间号：</p>' +
          '<div class="lan-code">' + state.pendingRoom + '</div>' +
          '<p class="hint">点击下方按钮加入房间，并自动解锁手机音效。进入大厅后可独立调整你的装备、技能与穿搭。</p>' +
          '</div>' +
          row(btn('lan:cancelPending', '暂不加入'), btn('lan:join:' + state.pendingRoom, '一键加入房间', 'primary')),
      };
    }

    // 3. Idle entry (Create or Join)
    if (state.mode === 'idle') {
      return {
        title: '面对面双机联机',
        ico: 'bond',
        body:
          '<p class="hint">两台手机各自一屏横屏双手操控！房主建房后生成离线像素二维码，朋友用 iPhone 相机一扫即进 Safari，无需安装、不走公网。</p>' +
          '<div class="lan-tip-hot">提示：建议安卓房主打开「个人热点」让 iPhone 连接，零流量消耗、延迟低于 15ms，且不受商场/校园公共 Wi-Fi 设备隔离影响。</div>' +
          row(btn('lan:create', icon('spark') + '创建房间（当房主）', 'primary')) +
          '<h3>或输入 4 位房间号加入</h3>' +
          '<div class="lan-input-row">' +
          '<input id="lan-room-input" class="lan-input" maxlength="4" autocomplete="off" spellcheck="false" placeholder="ABCD" aria-label="输入4位房间号">' +
          btn('lan:joinInput', '加入房间') +
          '</div>' +
          row(btn('close', '返回')),
      };
    }

    // 4. Active Room (QR Invite + Lobby)
    const pactIds=isHost()?save.options().contracts:state.contracts||[];
    const pactInfo='契约 '+pactIds.length*2+' · '+(pactIds.map(id=>StarBattle.contracts[id][0]).join('、')||'未启用')+' · 图鉴克制以房主为准';
    const mine = myProfile();
    const peer = state.peerProfile;
    const hr = state.hostRole;
    const gr = 1 - hr;
    const roles = [
      hr === 0 ? { who: '房主', me: isHost(), online: isHost() || state.peerOnline, p: isHost() ? mine : peer }
        : { who: '搭档', me: isGuest(), online: isGuest() || state.peerOnline, p: isGuest() ? mine : peer },
      hr === 1 ? { who: '房主', me: isHost(), online: isHost() || state.peerOnline, p: isHost() ? mine : peer }
        : { who: '搭档', me: isGuest(), online: isGuest() || state.peerOnline, p: isGuest() ? mine : peer },
    ];
    const combo = comboFor([roles[0].p?.kit || ['wand', 'scarf', 'meteor'], roles[1].p?.kit || ['wand', 'feather', 'bloom']]);
    const h = currentHost();
    const url = roomUrl();

    let qrBlock = '';
    if (isHost() && (state.showQr || !state.peerOnline)) {
      qrBlock =
        '<div class="lan-qr-box">' +
        '<div class="lan-qr-compact">' +
        '<div class="lan-qr-frame"><canvas id="lan-qr-canvas" width="196" height="196" aria-label="面对面联机二维码"></canvas></div>' +
        '<div>' +
        '<div class="row" style="justify-content:flex-start;margin:0 0 .35em"><span class="lan-code">' + state.room + '</span><span class="lan-host-badge">' + h.label + '</span></div>' +
        '<div class="lan-url" id="lan-join-url">' + url + '</div>' +
        '<div class="row" style="justify-content:flex-start;margin:.45em 0 0">' +
        btn('lan:switchHost', state.hosts.length > 1 ? '切换热点/Wi-Fi地址 (' + (state.hostIndex + 1) + '/' + state.hosts.length + ')' : '刷新本机地址') +
        btn('lan:copyUrl', '复制链接') +
        (state.peerOnline ? btn('lan:toggleQr', '收起二维码') : '') +
        '</div>' +
        '</div></div>' +
        '<div class="lan-tip-hot">建议安卓开个人热点让苹果连接，不耗流量、不受公共 Wi-Fi 隔离影响。用 iPhone 相机对准上方二维码即可直连 Safari！</div>' +
        '</div>';
    }

    const cards =
      '<div class="lan-players">' +
      roles.map((r, id) =>
        '<div class="lan-card role-' + id + (r.me ? ' me' : '') + (r.online ? ' ready' : '') + '">' +
        '<div class="lan-card-head"><strong>' + people[id] + '</strong>' +
        '<span class="lan-pill ' + (r.online ? 'on' : 'wait') + '">' + (r.me ? '我 · ' : '') + r.who + (r.online ? ' · 在线' : ' · 等待扫码') + '</span></div>' +
        '<small>' + playerSummary(r.p) + '</small>' +
        '</div>'
      ).join('') +
      '</div>';

    const statusLine = row(
      '房间 ' + state.room,
      state.peerOnline ? '双方已连接' : '等待朋友扫码加入',
      '延迟 ' + (state.pingMs != null ? state.pingMs + ' ms' : '测量中'),
      icon('bond') + combo.name
    );

    const selfActions = row(
      btn('lan:swapRole', '互换 媛媛/dandan'),
      btn('lan:myGear', icon('bag') + '我的装备'),
      btn('lan:myWardrobe', icon('spark') + '我的衣橱'),
      isHost() && state.peerOnline && !state.showQr ? btn('lan:toggleQr', '显示二维码') : ''
    );

    let modePicker = '';
    if (isHost()) {
      const tabs = row(
        btn('lan:tab:stage', '主线 12 关', state.lobbyTab === 'stage' ? 'on' : ''),
        btn('lan:tab:trial', '首领试炼', state.lobbyTab === 'trial' ? 'on' : ''),
        btn('lan:tab:night', '无尽星夜', state.lobbyTab === 'night' ? 'on' : '')
      );
      if (state.lobbyTab === 'stage') {
        const hardOpen = save.hardOpen(state.selectedStage);
        const grid = stages.map((st, idx) => {
          const unlocked = save.unlocked(idx, state.selectedHard);
          return btn('lan:stage:' + idx, pad(idx) + (st.boss ? '👑' : ''), state.selectedStage === idx ? 'on' : '', !unlocked);
        }).join('');
        const st = stages[state.selectedStage];
        modePicker =
          '<div class="lan-stage-pick">' + tabs +
          '<div class="lan-stage-grid">' + grid + '</div>' +
          '<div class="lan-stage-meta"><span>' + pad(state.selectedStage) + ' · ' + st.title + (state.selectedHard ? '（星蚀）' : '（普通）') + '</span>' +
          btn('lan:toggleHard', (state.selectedHard ? '星蚀' : '普通') + ' ⇄', '', !hardOpen) + '</div>' +
          row(btn('pact','星辉契约','',save.done<6),pactInfo)+
          row(btn('lan:goStage', icon('cross') + (state.peerOnline ? '双机出发！' : '等待搭档加入…'), 'primary', !state.peerOnline)) +
          '</div>';
      } else if (state.lobbyTab === 'trial') {
        const unlocked = save.done >= (state.trialSet === 'classic' ? 6 : 12);
        modePicker =
          '<div class="lan-stage-pick">' + tabs +
          row(
            btn('lan:trialSet:classic', '星愿三首领', state.trialSet === 'classic' ? 'on' : ''),
            btn('lan:trialSet:dawn', '晨光三首领', state.trialSet === 'dawn' ? 'on' : ''),
            btn('lan:trialSet:both', '双卷六首领', state.trialSet === 'both' ? 'on' : '')
          ) +
          row(btn('lan:goTrial', icon('crown') + (unlocked ? '开启双机试炼' : '房主需先过普通第 ' + (state.trialSet === 'classic' ? 6 : 12) + ' 关'), 'primary', !state.peerOnline || !unlocked)) +
          '</div>';
      } else {
        const unlocked = save.done >= 6;
        modePicker =
          '<div class="lan-stage-pick">' + tabs +
          '<p class="light" style="margin:.35em 0">每两波选一份祝福，双机共享无尽星图，结算各自保留战绩与金币。</p>' +
          row(btn('lan:goNight', icon('spark') + (unlocked ? '双机无尽启航' : '房主需先过普通第 6 关'), 'primary', !state.peerOnline || !unlocked)) +
          '</div>';
      }
    } else {
      const st = stages[state.selectedStage] || stages[0];
      const modeText = state.lobbyTab === 'trial' ? '首领试炼' : state.lobbyTab === 'night' ? '无尽星夜' : pad(state.selectedStage) + ' ' + st.title + (state.selectedHard ? '（星蚀）' : '（普通）');
      modePicker = (state.lobbyTab==='stage'?row(pactInfo):'')+'<p class="hint">房主正在选择：<b>' + modeText + '</b>。你可以先点击上方「我的装备 / 我的衣橱」自由搭配，等待房主开战！</p>';
    }

    return {
      title: '面对面联机大厅',
      ico: 'bond',
      wide: true,
      body:
        qrBlock +
        statusLine +
        cards +
        selfActions +
        modePicker +
        row(btn('lan:leave', isHost() ? '解散房间' : '离开房间'), btn('close', '收起弹窗')),
    };
  }

  function paintDialog(dialog) {
    const qrCanvas = dialog.querySelector('#lan-qr-canvas');
    if (qrCanvas && state.room && window.StarQR) {
      try {
        StarQR.draw(qrCanvas, roomUrl(), { size: 224, quiet: 4 });
      } catch {}
    }
    const input = dialog.querySelector('#lan-room-input');
    if (input) {
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          command('lan:joinInput');
        }
      });
    }
  }

  // ================ Commands ================
  function command(code) {
    if (!code.startsWith('lan')) return false;
    const [, sub, arg] = code.split(':');
    if (!sub) {
      ui.show('lan');
      fetchLanInfo().then(() => {
        if (ui.getState().menu === 'lan') ui.show('lan', true);
      });
      return true;
    }
    switch (sub) {
      case 'create': {
        manualLeave = false;
        connectWs(() => sendRaw({ t: 'create' }));
        return true;
      }
      case 'joinInput': {
        const input = document.getElementById('lan-room-input');
        const room = String(input?.value || '').trim().toUpperCase();
        if (room.length < 4) { ui.toast('请输入 4 位房间号'); return true; }
        manualLeave = false;
        connectWs(() => sendRaw({ t: 'join', room }));
        return true;
      }
      case 'join': {
        const room = String(arg || state.pendingRoom || '').trim().toUpperCase();
        if (!room) return true;
        manualLeave = false;
        connectWs(() => sendRaw({ t: 'join', room }));
        return true;
      }
      case 'cancelPending': {
        state.pendingRoom = '';
        ui.hide();
        return true;
      }
      case 'switchHost': {
        if (state.hosts.length > 1) {
          state.hostIndex = (state.hostIndex + 1) % state.hosts.length;
          ui.show('lan', true);
          ui.toast('已切换为 ' + currentHost().label + ' · ' + currentHost().ip);
        } else {
          fetchLanInfo().then(() => {
            ui.show('lan', true);
            ui.toast('已刷新本机局域网地址');
          });
        }
        return true;
      }
      case 'copyUrl': {
        const u = roomUrl();
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(u).then(() => ui.toast('联机链接已复制')).catch(() => ui.toast('请长按上方地址复制'));
        } else {
          ui.toast('请长按上方地址复制');
        }
        return true;
      }
      case 'toggleQr': {
        state.showQr = !state.showQr;
        ui.show('lan', true);
        return true;
      }
      case 'swapRole': {
        state.hostRole = 1 - state.hostRole;
        saveSession();
        sendRelay({ k: 'swapRole' });
        syncLobbyMeta();
        ui.show('lan', true);
        updateHeaderBadge();
        return true;
      }
      case 'myGear': {
        ui.openFromLobby('gear:' + myRole());
        return true;
      }
      case 'myWardrobe': {
        ui.openFromLobby('wardrobe:' + myRole());
        return true;
      }
      case 'tab': {
        state.lobbyTab = arg || 'stage';
        syncLobbyMeta();
        ui.show('lan', true);
        return true;
      }
      case 'stage': {
        state.selectedStage = Number(arg) || 0;
        if (state.selectedHard && !ui.save.hardOpen(state.selectedStage)) state.selectedHard = false;
        syncLobbyMeta();
        ui.show('lan', true);
        return true;
      }
      case 'toggleHard': {
        if (!ui.save.hardOpen(state.selectedStage)) return true;
        state.selectedHard = !state.selectedHard;
        if (!ui.save.unlocked(state.selectedStage, state.selectedHard)) {
          state.selectedStage = ui.save.nextStage(state.selectedStage >= 6 ? 6 : 0, state.selectedHard);
        }
        syncLobbyMeta();
        ui.show('lan', true);
        return true;
      }
      case 'trialSet': {
        state.trialSet = arg || 'classic';
        syncLobbyMeta();
        ui.show('lan', true);
        return true;
      }
      case 'goStage': {
        if (!isHost() || !state.peerOnline) return true;
        if (!ui.save.unlocked(state.selectedStage, state.selectedHard)) return true;
        ui.save.d.selected = state.selectedStage;
        ui.save.d.hard = state.selectedHard;
        ui.save.write();
        ui.go('fight');
        return true;
      }
      case 'goTrial': {
        if (!isHost() || !state.peerOnline) return true;
        // prepare() binds the actual co-op loadout and best time, also on retries.
        ui.go('fight', new StarTrial.Trial(ui.save, state.trialSet));
        return true;
      }
      case 'goNight': {
        if (!isHost() || !state.peerOnline) return true;
        const r = new StarNight.Run(ui.save);
        r.options = mergeOptions(r.options);
        r.key = StarTrial.keyFor(r.options);
        ui.go('fight', r);
        return true;
      }
      case 'leave': {
        resetLanState(false);
        ui.toast('已退出面对面联机');
        if (ui.getState().scene === 'fight') ui.go('map');
        else ui.hide();
        return true;
      }
      case 'backLobby': {
        if (isHost()) sendRelay({ k: 'nav', to: 'map', openLobby: true });
        mirror = null;
        state.waitingPeer = false;
        ui.go('map');
        ui.show('lan');
        return true;
      }
      case 'toggleHands': {
        const currentOn = shouldUseHandsUI();
        state.manualHands = !currentOn;
        updateHandsMode();
        ui.toast(state.manualHands ? '已切换：手游双手大键布局' : '已切换：经典触控键位');
        if (ui.getState().menu) ui.show(ui.getState().menu, true);
        return true;
      }
      case 'dismissRotate': {
        state.rotateDismissed = true;
        updateRotateAndSafariTips();
        return true;
      }
      case 'dismissSafari': {
        state.safariTipDismissed = true;
        updateRotateAndSafariTips();
        return true;
      }
    }
    return false;
  }

  function onHostNavigateMap() {
    if (isHost()) sendRelay({ k: 'nav', to: 'map', openLobby: false });
  }

  function onLocalProfileChanged() {
    if (isInRoom()) syncLobbyMeta();
  }

  function checkAutoJoin() {
    if (!isSupported()) return;
    const params = new URLSearchParams(location.search);
    const urlRoom = String(params.get('room') || '').trim().toUpperCase();
    const saved = loadSession();

    if (urlRoom && saved && saved.room === urlRoom && saved.token) {
      // Same room after page reload: seamlessly rejoin!
      state.mode = saved.mode;
      state.room = saved.room;
      state.token = saved.token;
      state.hostRole = saved.hostRole || 0;
      manualLeave = false;
      connectWs(() => sendRaw({ t: 'rejoin', room: state.room, token: state.token }));
      return;
    }

    if (urlRoom && /^[A-Z0-9]{4,5}$/.test(urlRoom)) {
      state.pendingRoom = urlRoom;
      setTimeout(() => ui.show('lan'), 80);
      return;
    }

    if (saved && saved.room && saved.token) {
      state.mode = saved.mode;
      state.room = saved.room;
      state.token = saved.token;
      state.hostRole = saved.hostRole || 0;
      manualLeave = false;
      connectWs(() => sendRaw({ t: 'rejoin', room: state.room, token: state.token }));
    }
  }

  function init(bridge) {
    ui = bridge;
    bindHandsControls();
    installMobileViewportLock();
    const onResize = () => { syncVisualViewport(); updateRotateAndSafariTips(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => {
      onResize();
      setTimeout(onResize, 160);
      setTimeout(onResize, 380);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && isInRoom() && (!ws || ws.readyState !== WebSocket.OPEN)) {
        reconnectAttempt = 0;
        connectWs(() => sendRaw({ t: 'rejoin', room: state.room, token: state.token }));
      }
    });
    updateHeaderBadge();
    checkAutoJoin();
  }

  window.StarLan = {
    init,
    command,
    buildDialog,
    paintDialog,
    isSupported,
    isInRoom,
    isHost,
    isGuest,
    isActiveBattle,
    isHostActive,
    isGuestActive,
    isPausedWaiting: () => isHostActive() && state.waitingPeer,
    myRole,
    peerRole,
    mergeOptions,
    onHostBattlePrepared,
    recordEvent,
    hostKeys,
    hostTick,
    onHostFinish,
    onHostNavigateMap,
    onLocalProfileChanged,
    setGuestInputFromKeys,
    guestTick,
    getMirror: () => mirror,
    shouldUseHandsUI,
    updateHandsMode,
    updateHandsHUD,
    clearHandsInput,
    getState: () => ({ ...state }),
    requestHostStart: () => sendRelay({ k: 'guestStart' }),
    // Test & debug helpers
    roomUrl,
    disconnectForTest() { if (ws) ws.close(); },
  };
})();
