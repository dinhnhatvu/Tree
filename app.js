(function () {
  const STORAGE_KEY = 'tree_pdf_simple_v1';
  const NODE_R = 24;

  const COLORS = {
    white:  { fill: '#ffffff', stroke: '#1e293b', text: '#0f172a' },
    green:  { fill: '#d1fae5', stroke: '#059669', text: '#065f46' },
    red:    { fill: '#ffe4e6', stroke: '#e11d48', text: '#9f1239' },
    yellow: { fill: '#fef3c7', stroke: '#d97706', text: '#92400e' },
    purple: { fill: '#ede9fe', stroke: '#7c3aed', text: '#5b21b6' }
  };

  let uid = 1;
  const makeId = (p = 'id') => `${p}_${Date.now().toString(36)}_${uid++}`;

  // ===== TRẠNG THÁI ỨNG DỤNG =====
  let state = {
    docTitle: 'Bài giảng: Cây Nhị Phân',
    useArrow: true,
    currentIdx: 0,
    steps: []
  };

  let selected = null; // { type: 'node' | 'edge', id }
  let drag = null;     // { type: 'node' | 'link', ... }
  let undoStack = [];
  let editingNodeId = null;

  // ===== DOM =====
  const el = {
    docTitle: document.getElementById('doc-title'),
    btnSaveJson: document.getElementById('btn-save-json'),
    inputLoadJson: document.getElementById('input-load-json'),
    btnOpenPdf: document.getElementById('btn-open-pdf'),

    stepCount: document.getElementById('step-count'),
    stepsList: document.getElementById('steps-list'),
    btnAddStep: document.getElementById('btn-add-step'),
    btnDupStep: document.getElementById('btn-dup-step'),

    stepBadge: document.getElementById('step-badge'),
    stepTitle: document.getElementById('step-title'),
    stepNote: document.getElementById('step-note'),

    quickNodeInput: document.getElementById('quick-node-input'),
    btnAddNode: document.getElementById('btn-add-node'),
    chkArrow: document.getElementById('chk-arrow'),
    btnDeleteSelected: document.getElementById('btn-delete-selected'),
    btnUndo: document.getElementById('btn-undo'),
    btnClear: document.getElementById('btn-clear'),

    canvasBox: document.getElementById('canvas-box'),
    svg: document.getElementById('canvas-svg'),
    layerEdges: document.getElementById('layer-edges'),
    layerTemp: document.getElementById('layer-temp'),
    layerNodes: document.getElementById('layer-nodes'),
    inlineEditor: document.getElementById('inline-editor'),

    pdfModal: document.getElementById('pdf-modal'),
    btnClosePdf: document.getElementById('btn-close-pdf'),
    pdfPreview: document.getElementById('pdf-preview'),
    pdfStatus: document.getElementById('pdf-status'),
    btnDownloadPdf: document.getElementById('btn-download-pdf'),
    btnPrintPdf: document.getElementById('btn-print-pdf'),
    printArea: document.getElementById('print-area'),
    toast: document.getElementById('toast')
  };

  // ===== HÀM HỖ TRỢ =====
  const step = () => state.steps[state.currentIdx];

  function createStarterState() {
    const n1 = makeId('n'), n2 = makeId('n'), n3 = makeId('n');
    return {
      docTitle: 'Bài giảng: Cây Nhị Phân',
      useArrow: true,
      currentIdx: 0,
      steps: [
        {
          id: makeId('s'),
          title: 'Bước 1: Cây ban đầu',
          note: '',
          nodes: [
            { id: n1, label: '6', x: 380, y: 80, color: 'white' },
            { id: n2, label: '3', x: 280, y: 170, color: 'white' },
            { id: n3, label: '9', x: 480, y: 170, color: 'white' }
          ],
          edges: [
            { id: makeId('e'), from: n1, to: n2 },
            { id: makeId('e'), from: n1, to: n3 }
          ]
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
          state = Object.assign(state, parsed);
          state.currentIdx = Math.min(state.currentIdx || 0, state.steps.length - 1);
          return;
        }
      }
    } catch (_) {}
    state = createStarterState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function pushUndo() {
    undoStack.push(JSON.stringify(step()));
    if (undoStack.length > 35) undoStack.shift();
  }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('opacity-0');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.toast.classList.add('opacity-0'), 2000);
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }

  function getPoint(e) {
    const r = el.svg.getBoundingClientRect();
    return {
      x: Math.round(e.clientX - r.left),
      y: Math.round(e.clientY - r.top)
    };
  }

  // Tìm vị trí trống gọn gàng trên bảng vẽ để node mới không đè lên node cũ
  function findFreeSpot(existingNodes, canvasW, canvasH) {
    const stepX = 68;
    const stepY = 68;
    const startX = 70;
    const startY = 66;
    const cols = Math.max(4, Math.floor((canvasW - 100) / stepX));
    const maxRows = Math.max(4, Math.floor((canvasH - 100) / stepY));

    for (let r = 0; r < maxRows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * stepX;
        const y = startY + r * stepY;
        const hit = existingNodes.some(n => Math.hypot(n.x - x, n.y - y) < NODE_R * 2.2);
        if (!hit) return { x, y };
      }
    }
    return {
      x: Math.round(canvasW / 2 + (Math.random() - 0.5) * 120),
      y: Math.round(canvasH / 2 + (Math.random() - 0.5) * 80)
    };
  }

  // ===== VẼ GIAO DIỆN =====
  function renderAll() {
    el.docTitle.value = state.docTitle;
    el.chkArrow.checked = state.useArrow;
    el.stepCount.textContent = state.steps.length;
    el.stepBadge.textContent = `Bước ${state.currentIdx + 1}`;
    el.stepTitle.value = step().title || '';
    el.stepNote.value = step().note || '';
    el.btnDeleteSelected.disabled = !selected;

    renderStepsList();
    renderCanvas();
    saveState();
  }

  function renderStepsList() {
    el.stepsList.innerHTML = '';
    state.steps.forEach((s, idx) => {
      const active = idx === state.currentIdx;
      const item = document.createElement('div');
      item.className = `group rounded-lg p-2 border cursor-pointer transition ${
        active
          ? 'bg-indigo-50 border-indigo-400 shadow-sm'
          : 'bg-white border-slate-200 hover:bg-slate-50'
      }`;

      item.innerHTML = `
        <div class="flex items-start justify-between gap-1">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}">B${idx + 1}</span>
              <span class="text-[10px] text-slate-400">${s.nodes.length} node</span>
            </div>
            <div class="text-xs font-bold text-slate-800 truncate mt-1">${esc(s.title || `Bước ${idx + 1}`)}</div>
          </div>
          <div class="flex flex-col opacity-0 group-hover:opacity-100 transition text-[10px] text-slate-400">
            <button data-act="up" class="hover:text-indigo-600 px-0.5" title="Lên">▲</button>
            <button data-act="down" class="hover:text-indigo-600 px-0.5" title="Xuống">▼</button>
            <button data-act="del" class="hover:text-rose-600 px-0.5" title="Xóa bước">✕</button>
          </div>
        </div>
      `;

      item.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (btn) {
          e.stopPropagation();
          const act = btn.dataset.act;
          if (act === 'up' && idx > 0) {
            [state.steps[idx - 1], state.steps[idx]] = [state.steps[idx], state.steps[idx - 1]];
            if (state.currentIdx === idx) state.currentIdx = idx - 1;
            else if (state.currentIdx === idx - 1) state.currentIdx = idx;
            renderAll();
          } else if (act === 'down' && idx < state.steps.length - 1) {
            [state.steps[idx + 1], state.steps[idx]] = [state.steps[idx], state.steps[idx + 1]];
            if (state.currentIdx === idx) state.currentIdx = idx + 1;
            else if (state.currentIdx === idx + 1) state.currentIdx = idx;
            renderAll();
          } else if (act === 'del') {
            if (state.steps.length <= 1) {
              toast('Cần giữ lại ít nhất 1 bước!');
              return;
            }
            state.steps.splice(idx, 1);
            state.currentIdx = Math.min(state.currentIdx, state.steps.length - 1);
            selected = null;
            undoStack = [];
            renderAll();
          }
          return;
        }
        closeInlineEditor();
        state.currentIdx = idx;
        selected = null;
        undoStack = [];
        renderAll();
      });

      el.stepsList.appendChild(item);
    });
  }

  function renderCanvas() {
    const s = step();
    const map = new Map(s.nodes.map(n => [n.id, n]));

    el.layerEdges.innerHTML = '';
    el.layerNodes.innerHTML = '';

    // 1. Vẽ các cạnh nối
    s.edges.forEach(edge => {
      const a = map.get(edge.from);
      const b = map.get(edge.to);
      if (!a || !b) return;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const x1 = a.x + (dx / dist) * NODE_R;
      const y1 = a.y + (dy / dist) * NODE_R;
      const endOffset = state.useArrow ? NODE_R + 4 : NODE_R;
      const x2 = b.x - (dx / dist) * endOffset;
      const y2 = b.y - (dy / dist) * endOffset;

      const isSel = selected && selected.type === 'edge' && selected.id === edge.id;
      const g = svgEl('g', { class: `edge-group ${isSel ? 'selected' : ''}` });

      const lineAttrs = {
        x1, y1, x2, y2,
        stroke: isSel ? '#4f46e5' : '#334155',
        'stroke-width': isSel ? '3.2' : '2.2',
        class: 'edge-line'
      };
      if (state.useArrow) {
        lineAttrs['marker-end'] = isSel ? 'url(#arrow-sel)' : 'url(#arrow)';
      }

      const line = svgEl('line', lineAttrs);
      const hit = svgEl('line', { x1, y1, x2, y2, class: 'edge-hit' });

      g.appendChild(line);
      g.appendChild(hit);

      g.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        closeInlineEditor();
        selected = { type: 'edge', id: edge.id };
        el.btnDeleteSelected.disabled = false;
        renderCanvas();
      });

      g.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        pushUndo();
        s.edges = s.edges.filter(x => x.id !== edge.id);
        if (selected && selected.id === edge.id) selected = null;
        renderAll();
      });

      el.layerEdges.appendChild(g);
    });

    // 2. Vẽ các node
    s.nodes.forEach(node => {
      const pal = COLORS[node.color] || COLORS.white;
      const isSel = selected && selected.type === 'node' && selected.id === node.id;

      const g = svgEl('g', {
        transform: `translate(${node.x}, ${node.y})`,
        class: `node-group ${isSel ? 'selected' : ''}`
      });

      const circle = svgEl('circle', {
        r: NODE_R,
        fill: pal.fill,
        stroke: pal.stroke,
        'stroke-width': '2.4',
        class: 'node-circle'
      });

      const text = svgEl('text', {
        x: 0,
        y: 1,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': String(node.label).length > 3 ? '12' : '15',
        'font-weight': '700',
        fill: pal.text,
        'pointer-events': 'none'
      });
      text.textContent = node.label;

      // Chấm xanh "+" bên dưới node để kéo nối cạnh sang node khác
      const handle = svgEl('g', {
        class: 'link-handle',
        transform: `translate(0, ${NODE_R + 2})`
      });
      const hDot = svgEl('circle', {
        r: 8.5,
        fill: '#4f46e5',
        stroke: '#ffffff',
        'stroke-width': '1.8'
      });
      const hTxt = svgEl('text', {
        x: 0,
        y: 0.5,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': '12',
        'font-weight': '800',
        fill: '#ffffff',
        'pointer-events': 'none'
      });
      hTxt.textContent = '+';
      handle.appendChild(hDot);
      handle.appendChild(hTxt);

      handle.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        closeInlineEditor();
        const pt = getPoint(e);
        drag = {
          type: 'link',
          fromId: node.id,
          startX: node.x,
          startY: node.y + NODE_R + 2,
          currX: pt.x,
          currY: pt.y
        };
        renderTempLine();
      });

      g.appendChild(circle);
      g.appendChild(text);
      g.appendChild(handle);

      g.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        closeInlineEditor();
        selected = { type: 'node', id: node.id };
        el.btnDeleteSelected.disabled = false;
        const pt = getPoint(e);
        drag = {
          type: 'node',
          id: node.id,
          dx: pt.x - node.x,
          dy: pt.y - node.y,
          moved: false
        };
        renderCanvas();
      });

      g.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        openInlineEditor(node);
      });

      el.layerNodes.appendChild(g);
    });
  }

  function renderTempLine() {
    el.layerTemp.innerHTML = '';
    if (!drag || drag.type !== 'link') return;
    const attrs = {
      x1: drag.startX,
      y1: drag.startY,
      x2: drag.currX,
      y2: drag.currY,
      stroke: '#6366f1',
      'stroke-width': '2.4',
      'stroke-dasharray': '5 4'
    };
    if (state.useArrow) attrs['marker-end'] = 'url(#arrow-temp)';
    el.layerTemp.appendChild(svgEl('line', attrs));
  }

  // ===== SỬA CHỮ TRỰC TIẾP TRÊN NODE =====
  function openInlineEditor(node) {
    editingNodeId = node.id;
    el.inlineEditor.value = node.label;
    el.inlineEditor.style.left = `${Math.max(8, node.x - 32)}px`;
    el.inlineEditor.style.top = `${Math.max(8, node.y - 16)}px`;
    el.inlineEditor.classList.remove('hidden');
    el.inlineEditor.focus();
    el.inlineEditor.select();
  }

  function closeInlineEditor(save = true) {
    if (!editingNodeId) return;
    const node = step().nodes.find(n => n.id === editingNodeId);
    if (save && node) {
      const val = el.inlineEditor.value.trim();
      if (val && val !== node.label) {
        pushUndo();
        node.label = val;
        renderAll();
      }
    }
    editingNodeId = null;
    el.inlineEditor.classList.add('hidden');
  }

  // ===== THÊM / XÓA NODE & CẠNH =====
  function addNodeAt(x, y, label = null, openEdit = true) {
    pushUndo();
    const s = step();
    let val = label;
    if (val === null) {
      const nums = s.nodes.map(n => Number(n.label)).filter(v => !Number.isNaN(v));
      val = nums.length ? String(Math.max(...nums) + 1) : '1';
    }
    const node = {
      id: makeId('n'),
      label: String(val),
      x: Math.round(x),
      y: Math.round(y),
      color: 'white'
    };
    s.nodes.push(node);
    selected = { type: 'node', id: node.id };
    renderAll();
    if (openEdit) openInlineEditor(node);
  }

  // Thêm nhanh 1 hoặc nhiều node từ ô nhập số (VD: "4" hoặc "1 2 4 3 7")
  function addNodesFromQuickInput() {
    closeInlineEditor();
    const raw = el.quickNodeInput.value.trim();
    const rect = el.svg.getBoundingClientRect();
    const s = step();

    if (!raw) {
      const pos = findFreeSpot(s.nodes, rect.width || 700, rect.height || 420);
      addNodeAt(pos.x, pos.y, null, true);
      return;
    }

    const tokens = raw.split(/[\s,;]+/).map(t => t.trim()).filter(Boolean);
    if (!tokens.length) return;

    pushUndo();
    let lastNode = null;
    tokens.forEach(tok => {
      const pos = findFreeSpot(s.nodes, rect.width || 700, rect.height || 420);
      const node = {
        id: makeId('n'),
        label: tok,
        x: pos.x,
        y: pos.y,
        color: 'white'
      };
      s.nodes.push(node);
      lastNode = node;
    });

    if (lastNode) selected = { type: 'node', id: lastNode.id };
    el.quickNodeInput.value = '';
    el.quickNodeInput.focus();
    renderAll();
    if (tokens.length > 1) toast(`Đã thêm ${tokens.length} node!`);
  }

  function deleteSelected() {
    if (!selected) return;
    pushUndo();
    const s = step();
    if (selected.type === 'node') {
      const id = selected.id;
      s.nodes = s.nodes.filter(n => n.id !== id);
      s.edges = s.edges.filter(e => e.from !== id && e.to !== id);
    } else if (selected.type === 'edge') {
      s.edges = s.edges.filter(e => e.id !== selected.id);
    }
    selected = null;
    renderAll();
  }

  // ===== TÍNH KHUNG BAO CHUẨN HÓA CHO CÂY =====
  function getStepBounds(s) {
    const pad = NODE_R + 14;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    s.nodes.forEach(n => {
      minX = Math.min(minX, n.x - pad);
      maxX = Math.max(maxX, n.x + pad);
      minY = Math.min(minY, n.y - pad);
      maxY = Math.max(maxY, n.y + pad);
    });
    const vbW = Math.max(140, Math.ceil(maxX - minX));
    const vbH = Math.max(100, Math.ceil(maxY - minY));
    return { minX, minY, vbW, vbH };
  }

  // ===== VẼ ẢNH PNG BẰNG CANVAS 2D (KHẮC PHỤC HOÀN TOÀN LỖI MẤT/CẮT ẢNH CỦA HTML2CANVAS) =====
  function buildStepImageMarkup(s, maxW, maxH) {
    if (!s.nodes.length) {
      return `<div style="color:#94a3b8;font-size:12px;padding:30px 0;">(Chưa có hình vẽ)</div>`;
    }

    const { minX, minY, vbW, vbH } = getStepBounds(s);
    const displayScale = Math.min(1.1, maxW / vbW, maxH / vbH);
    const outW = Math.max(80, Math.round(vbW * displayScale));
    const outH = Math.max(60, Math.round(vbH * displayScale));

    // Vẽ ở độ phân giải 3x để nét vẽ và chữ cực kỳ sắc nét khi xuất PDF
    const dpr = 3;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(outW * dpr);
    canvas.height = Math.round(outH * dpr);

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.scale(dpr * displayScale, dpr * displayScale);
    ctx.translate(-minX, -minY);

    const map = new Map(s.nodes.map(n => [n.id, n]));

    // 1. Vẽ các cạnh & đầu mũi tên
    s.edges.forEach(edge => {
      const a = map.get(edge.from);
      const b = map.get(edge.to);
      if (!a || !b) return;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;

      const x1 = a.x + ux * NODE_R;
      const y1 = a.y + uy * NODE_R;

      if (state.useArrow) {
        const tipX = b.x - ux * (NODE_R + 1.5);
        const tipY = b.y - uy * (NODE_R + 1.5);
        const headLen = 11;
        const headHalfW = 4.6;
        const baseX = tipX - ux * headLen;
        const baseY = tipY - uy * headLen;
        const px = -uy;
        const py = ux;

        // Thân mũi tên
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(baseX + ux * 1.5, baseY + uy * 1.5);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Đầu mũi tên tam giác
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(baseX + px * headHalfW, baseY + py * headHalfW);
        ctx.lineTo(baseX - px * headHalfW, baseY - py * headHalfW);
        ctx.closePath();
        ctx.fillStyle = '#334155';
        ctx.fill();
      } else {
        const x2 = b.x - ux * NODE_R;
        const y2 = b.y - uy * NODE_R;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    });

    // 2. Vẽ các node tròn và nhãn số
    s.nodes.forEach(n => {
      const pal = COLORS[n.color] || COLORS.white;
      const label = String(n.label);
      const fs = label.length > 3 ? 12 : 15;

      ctx.beginPath();
      ctx.arc(n.x, n.y, NODE_R, 0, Math.PI * 2);
      ctx.fillStyle = pal.fill;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = pal.stroke;
      ctx.stroke();

      ctx.fillStyle = pal.text;
      ctx.font = `700 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, n.x, n.y + 0.5);
    });

    ctx.restore();

    const dataUrl = canvas.toDataURL('image/png');
    return `<img src="${dataUrl}" width="${outW}" height="${outH}" alt="Sơ đồ cây" style="width:${outW}px;height:${outH}px;max-width:100%;height:auto;display:block;margin:0 auto;" />`;
  }

  // ===== TẠO SVG CHUẨN HÓA (GỐC 0,0) CHO CHẾ ĐỘ IN VECTOR =====
  function buildStepSvg(s, maxW, maxH) {
    if (!s.nodes.length) {
      return `<div style="color:#94a3b8;font-size:12px;padding:30px 0;">(Chưa có hình vẽ)</div>`;
    }

    const { minX, minY, vbW, vbH } = getStepBounds(s);
    const map = new Map(s.nodes.map(n => [n.id, n]));
    const mid = `m_${makeId('a')}`;

    let edgesMarkup = '';
    s.edges.forEach(edge => {
      const a = map.get(edge.from);
      const b = map.get(edge.to);
      if (!a || !b) return;
      const ax = a.x - minX, ay = a.y - minY;
      const bx = b.x - minX, by = b.y - minY;
      const dx = bx - ax, dy = by - ay;
      const d = Math.hypot(dx, dy) || 1;
      const x1 = ax + (dx / d) * NODE_R;
      const y1 = ay + (dy / d) * NODE_R;
      const endOff = state.useArrow ? NODE_R + 4 : NODE_R;
      const x2 = bx - (dx / d) * endOff;
      const y2 = by - (dy / d) * endOff;
      const markerAttr = state.useArrow ? `marker-end="url(#${mid})"` : '';
      edgesMarkup += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#334155" stroke-width="2.2" ${markerAttr} />`;
    });

    let nodesMarkup = '';
    s.nodes.forEach(n => {
      const pal = COLORS[n.color] || COLORS.white;
      const fs = String(n.label).length > 3 ? 12 : 15;
      const nx = (n.x - minX).toFixed(1);
      const ny = (n.y - minY).toFixed(1);
      nodesMarkup += `
        <g transform="translate(${nx}, ${ny})">
          <circle r="${NODE_R}" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="2.4" />
          <text x="0" y="1" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="700" fill="${pal.text}">${esc(n.label)}</text>
        </g>
      `;
    });

    const scale = Math.min(1.1, maxW / vbW, maxH / vbH);
    const outW = Math.round(vbW * scale);
    const outH = Math.round(vbH * scale);

    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="${outW}" height="${outH}" style="width:${outW}px;height:${outH}px;max-width:100%;height:auto;display:block;margin:0 auto;font-family:system-ui,-apple-system,sans-serif;">
        <defs>
          <marker id="${mid}" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
            <polygon points="0 0, 9 3.5, 0 7" fill="#334155" />
          </marker>
        </defs>
        ${edgesMarkup}
        ${nodesMarkup}
      </svg>
    `;
  }

  function buildPdfHtml(mode = 'raster') {
    const cols = Number(document.querySelector('input[name="pdf-cols"]:checked')?.value || 1);
    const maxW = cols === 2 ? 320 : 660;
    const maxH = cols === 2 ? 280 : 420;

    let html = `
      <div class="pdf-doc-head pdf-block">
        <div style="font-size:19px;font-weight:800;color:#0f172a;">${esc(state.docTitle || 'Bài giảng')}</div>
      </div>
    `;

    for (let i = 0; i < state.steps.length; i += cols) {
      const group = state.steps.slice(i, i + cols);
      html += `<div class="${cols === 2 ? 'pdf-row-2' : 'pdf-row-1'} pdf-block">`;
      group.forEach((s, offset) => {
        const idx = i + offset;
        const graphic = mode === 'vector'
          ? buildStepSvg(s, maxW, maxH)
          : buildStepImageMarkup(s, maxW, maxH);

        html += `
          <div class="pdf-card">
            <div class="pdf-card-head">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="display:inline-block;background:#4f46e5;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;line-height:1.2;">Bước ${idx + 1}</span>
                <span style="font-size:13px;font-weight:800;color:#0f172a;">${esc(s.title || `Bước ${idx + 1}`)}</span>
              </div>
              ${s.note ? `<div style="font-size:11.5px;color:#475569;margin-top:4px;line-height:1.4;">${esc(s.note)}</div>` : ''}
            </div>
            <div class="pdf-card-body">${graphic}</div>
          </div>
        `;
      });
      html += `</div>`;
    }
    return html;
  }

  function refreshPdfPreview() {
    el.pdfPreview.innerHTML = buildPdfHtml('raster');
  }

  async function downloadPdf() {
    if (!window.jspdf || !window.html2canvas) {
      toast('Đang offline — hãy dùng nút "In / Lưu PDF (Vector)"!');
      return;
    }
    el.pdfStatus.textContent = 'Đang xuất file PDF...';
    el.btnDownloadPdf.disabled = true;

    try {
      // Đảm bảo tất cả ảnh PNG trong khung xem trước đã nạp xong
      const imgs = Array.from(el.pdfPreview.querySelectorAll('img'));
      await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => { img.onload = res; img.onerror = res; })));

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 12;
      const usableW = pageW - margin * 2;
      const usableH = pageH - margin * 2;
      let cursorY = margin;

      const blocks = el.pdfPreview.querySelectorAll('.pdf-block');
      for (const block of blocks) {
        const canvas = await window.html2canvas(block, {
          scale: 2,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false
        });
        let imgW = usableW;
        let imgH = (canvas.height * imgW) / canvas.width;

        // Nếu 1 khối quá cao hơn cả 1 trang A4 thì tự thu gọn tỷ lệ cho vừa trang
        if (imgH > usableH) {
          const shrink = usableH / imgH;
          imgH = usableH;
          imgW = imgW * shrink;
        }

        if (cursorY + imgH > pageH - margin && cursorY > margin) {
          pdf.addPage();
          cursorY = margin;
        }

        const xPos = margin + (usableW - imgW) / 2;
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', xPos, cursorY, imgW, imgH);
        cursorY += imgH + 4;
      }

      const safeName = (state.docTitle || 'Bai_Giang_Cay')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      pdf.save(`${safeName || 'Bai_Giang'}.pdf`);
      el.pdfStatus.textContent = 'Đã tải file .PDF thành công!';
      toast('Đã tải file PDF!');
    } catch (err) {
      console.error(err);
      el.pdfStatus.textContent = 'Không thể tải trực tiếp — hãy dùng nút "In / Lưu PDF (Vector)".';
    } finally {
      el.btnDownloadPdf.disabled = false;
    }
  }

  // ===== SỰ KIỆN =====
  function bindEvents() {
    el.docTitle.addEventListener('input', () => { state.docTitle = el.docTitle.value; saveState(); });

    el.stepTitle.addEventListener('input', () => {
      step().title = el.stepTitle.value;
      renderStepsList();
      saveState();
    });
    el.stepNote.addEventListener('input', () => {
      step().note = el.stepNote.value;
      saveState();
    });

    el.btnAddStep.addEventListener('click', () => {
      closeInlineEditor();
      state.steps.push({
        id: makeId('s'),
        title: `Bước ${state.steps.length + 1}: `,
        note: '',
        nodes: [],
        edges: []
      });
      state.currentIdx = state.steps.length - 1;
      selected = null;
      undoStack = [];
      renderAll();
      el.stepTitle.focus();
    });

    el.btnDupStep.addEventListener('click', () => {
      closeInlineEditor();
      const clone = JSON.parse(JSON.stringify(step()));
      clone.id = makeId('s');
      clone.title = `Bước ${state.steps.length + 1}: `;
      state.steps.splice(state.currentIdx + 1, 0, clone);
      state.currentIdx += 1;
      selected = null;
      undoStack = [];
      renderAll();
      el.stepTitle.focus();
      toast('Đã nhân bản sang bước mới!');
    });

    // Thêm node nhanh bằng ô nhập số hoặc nút + Thêm
    el.btnAddNode.addEventListener('click', addNodesFromQuickInput);
    el.quickNodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addNodesFromQuickInput();
      }
    });

    document.querySelectorAll('button[data-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!selected || selected.type !== 'node') {
          toast('Hãy nhấn chọn 1 node trước khi đổi màu!');
          return;
        }
        const node = step().nodes.find(n => n.id === selected.id);
        if (!node) return;
        pushUndo();
        node.color = btn.dataset.color;
        renderAll();
      });
    });

    el.chkArrow.addEventListener('change', () => {
      state.useArrow = el.chkArrow.checked;
      renderAll();
    });

    el.btnDeleteSelected.addEventListener('click', deleteSelected);

    el.btnUndo.addEventListener('click', () => {
      if (!undoStack.length) return;
      state.steps[state.currentIdx] = JSON.parse(undoStack.pop());
      selected = null;
      renderAll();
    });

    el.btnClear.addEventListener('click', () => {
      if (!step().nodes.length) return;
      if (!confirm('Xóa hết các node trên bước này?')) return;
      pushUndo();
      step().nodes = [];
      step().edges = [];
      selected = null;
      renderAll();
    });

    // Tương tác trên canvas
    el.svg.addEventListener('mousedown', () => {
      closeInlineEditor();
      selected = null;
      el.btnDeleteSelected.disabled = true;
      renderCanvas();
    });

    el.svg.addEventListener('dblclick', (e) => {
      if (e.target !== el.svg) return;
      const pt = getPoint(e);
      addNodeAt(pt.x, pt.y, null, true);
    });

    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const pt = getPoint(e);
      if (drag.type === 'node') {
        const node = step().nodes.find(n => n.id === drag.id);
        if (!node) return;
        if (!drag.moved) {
          pushUndo();
          drag.moved = true;
        }
        node.x = Math.max(NODE_R + 6, Math.round(pt.x - drag.dx));
        node.y = Math.max(NODE_R + 6, Math.round(pt.y - drag.dy));
        renderCanvas();
      } else if (drag.type === 'link') {
        drag.currX = pt.x;
        drag.currY = pt.y;
        renderTempLine();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!drag) return;
      if (drag.type === 'link') {
        const pt = getPoint(e);
        const target = step().nodes.find(
          n => n.id !== drag.fromId && Math.hypot(n.x - pt.x, n.y - pt.y) <= NODE_R + 10
        );
        const fromId = drag.fromId;
        drag = null;
        el.layerTemp.innerHTML = '';

        if (target) {
          const exists = step().edges.some(
            ed => (ed.from === fromId && ed.to === target.id) || (ed.from === target.id && ed.to === fromId)
          );
          if (!exists) {
            pushUndo();
            step().edges.push({ id: makeId('e'), from: fromId, to: target.id });
            renderAll();
          }
        }
        return;
      }
      const moved = drag.moved;
      drag = null;
      if (moved) saveState();
    });

    // Inline editor events
    el.inlineEditor.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') closeInlineEditor(true);
      if (e.key === 'Escape') closeInlineEditor(false);
    });
    el.inlineEditor.addEventListener('blur', () => closeInlineEditor(true));

    // Lưu / Mở JSON
    el.btnSaveJson.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bai-giang-cay.json';
      a.click();
      URL.revokeObjectURL(url);
      toast('Đã lưu file .json!');
    });

    el.inputLoadJson.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !Array.isArray(parsed.steps) || !parsed.steps.length) throw new Error();
          state = Object.assign(state, parsed);
          state.currentIdx = 0;
          selected = null;
          renderAll();
          toast('Đã mở file thành công!');
        } catch (_) {
          toast('File không đúng định dạng!');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // PDF Modal
    el.btnOpenPdf.addEventListener('click', () => {
      closeInlineEditor();
      el.pdfModal.classList.remove('hidden');
      refreshPdfPreview();
    });
    el.btnClosePdf.addEventListener('click', () => el.pdfModal.classList.add('hidden'));
    document.querySelectorAll('input[name="pdf-cols"]').forEach(r => r.addEventListener('change', refreshPdfPreview));
    el.btnDownloadPdf.addEventListener('click', downloadPdf);
    el.btnPrintPdf.addEventListener('click', () => {
      el.printArea.innerHTML = buildPdfHtml('vector');
      window.print();
    });

    // Phím tắt
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        el.pdfModal.classList.add('hidden');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        el.btnUndo.click();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault();
        deleteSelected();
      }
    });
  }

  // Khởi động
  loadState();
  bindEvents();
  renderAll();
})();
