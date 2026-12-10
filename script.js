(() => {
  "use strict";

  /* ==================== TRẠNG THÁI ỨNG DỤNG ==================== */
  let nodeIdCounter = 1;
  let rootNode = null;
  let treeType = "bst"; // 'bst' | 'avl'
  let undoStack = [];
  let separator = ", ";
  let exportBg = "#F0F0F0";
  let showBalanceFactor = false;
  let showDropSlots = false;
  let practiceOpen = false;

  // Pan & Zoom (Pointer Events)
  let scale = 1;
  let panX = 0;
  let panY = 0;
  const activePointers = new Map();
  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let initialPinchDist = null;
  let initialPinchScale = 1;

  // Bóng luyện tập
  let poolBalls = [];   // [{ id, val }]
  let answerBalls = []; // [{ id, val, status }]
  let selectedPoolBallId = null;

  // Trình phát từng bước (Step Player)
  let stepSequence = []; // [{ tree, roles: Map<nodeId, role>, guidePath: [nodeId], caption, forceShowBf }]
  let currentStepIdx = 0;
  let stepOpTitle = "";
  let beforeOpSnapshot = null;
  let afterOpSnapshot = null;
  let viewingBefore = false;
  let autoPlayTimer = null;
  let simTimer = null;

  // Popover xóa nút đang chọn
  let selectedNodeForAction = null;

  // Lưu vết tọa độ nút & cạnh để làm mượt chuyển động (Smooth Transition)
  const prevNodeCoords = new Map(); // nodeId -> { x, y }
  const prevEdgeCoords = new Map(); // edgeKey -> { x1, y1, x2, y2 }
  let edgeAnimFrame = null;

  /* ==================== THAM CHIẾU DOM ==================== */
  const sidebarWrapper = document.getElementById("sidebar-wrapper");
  const mobileBackdrop = document.getElementById("mobile-backdrop");
  const btnToggleSidebar = document.getElementById("btn-toggle-sidebar");
  const btnOpenMobileSidebar = document.getElementById("btn-open-mobile-sidebar");
  const btnCloseMobileSidebar = document.getElementById("btn-close-mobile-sidebar");

  const arrayInput = document.getElementById("array-input");
  const readModeSelect = document.getElementById("read-mode");
  const btnBuildTree = document.getElementById("btn-build-tree");
  const btnSyncArray = document.getElementById("btn-sync-array");

  const insertNodeInput = document.getElementById("insert-node-input");
  const btnInsertNode = document.getElementById("btn-insert-node");
  const btnBalance = document.getElementById("btn-balance");
  const btnUndo = document.getElementById("btn-undo");
  const btnClearTree = document.getElementById("btn-clear-tree");

  const deleteStrategySelect = document.getElementById("delete-strategy");
  const balanceStrategySelect = document.getElementById("balance-strategy");
  const chkShowBf = document.getElementById("chk-show-bf");
  const chkShowSlots = document.getElementById("chk-show-slots");

  const outNlr = document.getElementById("out-nlr");
  const outLnr = document.getElementById("out-lnr");
  const outLrn = document.getElementById("out-lrn");

  const canvasStage = document.getElementById("canvas-stage");
  const viewportGroup = document.getElementById("viewport-group");
  const edgesLayer = document.getElementById("edges-layer");
  const guidePathLayer = document.getElementById("guide-path-layer");
  const dropzonesLayer = document.getElementById("dropzones-layer");
  const nodesLayer = document.getElementById("nodes-layer");
  const emptyCanvasHint = document.getElementById("empty-canvas-hint");

  // Popover xóa nút
  const nodeActionPopover = document.getElementById("node-action-popover");
  const nodePopoverTitle = document.getElementById("node-popover-title");
  const nodePopoverDesc = document.getElementById("node-popover-desc");
  const nodePopoverWarn = document.getElementById("node-popover-warn");
  const btnConfirmDelete = document.getElementById("btn-confirm-delete");
  const btnCancelDelete = document.getElementById("btn-cancel-delete");

  // Trình phát từng bước
  const stepPlayerCard = document.getElementById("step-player-card");
  const stepOpTitleEl = document.getElementById("step-op-title");
  const stepCounterEl = document.getElementById("step-counter");
  const stepCaptionEl = document.getElementById("step-caption");
  const btnToggleBeforeAfter = document.getElementById("btn-toggle-before-after");
  const btnToggleHistory = document.getElementById("btn-toggle-history");
  const btnClosePlayer = document.getElementById("btn-close-player");
  const btnStepPrev = document.getElementById("btn-step-prev");
  const btnStepNext = document.getElementById("btn-step-next");
  const btnStepAuto = document.getElementById("btn-step-auto");
  const btnStepSkip = document.getElementById("btn-step-skip");

  // Lịch sử
  const historyDrawer = document.getElementById("history-drawer");
  const historyList = document.getElementById("history-list");
  const btnClearHistory = document.getElementById("btn-clear-history");
  const btnCloseHistory = document.getElementById("btn-close-history");

  // Zoom & Practice
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomOut = document.getElementById("btn-zoom-out");
  const btnCenter = document.getElementById("btn-center");
  const zoomLabel = document.getElementById("zoom-label");
  const btnTogglePractice = document.getElementById("btn-toggle-practice");
  const btnClosePractice = document.getElementById("btn-close-practice");
  const ballDock = document.getElementById("ball-dock");
  const ballPoolEl = document.getElementById("ball-pool");
  const singleBallInput = document.getElementById("single-ball-input");
  const btnAddSingleBall = document.getElementById("btn-add-single-ball");
  const btnResetBalls = document.getElementById("btn-reset-balls");
  const answerDropzone = document.getElementById("answer-dropzone");
  const checkOrderType = document.getElementById("check-order-type");
  const btnCheckAnswer = document.getElementById("btn-check-answer");
  const btnClearAnswer = document.getElementById("btn-clear-answer");

  // Confirm Modal & Toast
  const confirmModal = document.getElementById("confirm-modal");
  const confirmModalTitle = document.getElementById("confirm-modal-title");
  const confirmModalMsg = document.getElementById("confirm-modal-msg");
  const btnModalOk = document.getElementById("btn-modal-ok");
  const btnModalCancel = document.getElementById("btn-modal-cancel");
  const toastEl = document.getElementById("toast");

  /* ==================== TIỆN ÍCH CHUNG ==================== */
  let toastTimeout = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function showConfirmDialog(title, message, onConfirm) {
    confirmModalTitle.textContent = title;
    confirmModalMsg.textContent = message;
    confirmModal.classList.remove("hidden");

    const cleanup = () => {
      confirmModal.classList.add("hidden");
      btnModalOk.onclick = null;
      btnModalCancel.onclick = null;
    };

    btnModalCancel.onclick = cleanup;
    btnModalOk.onclick = () => {
      cleanup();
      onConfirm();
    };
  }

  function createNode(val, forcedId = null) {
    return {
      id: forcedId || "n" + nodeIdCounter++,
      val: Number(val),
      left: null,
      right: null,
      x: 0,
      y: 0
    };
  }

  function cloneTree(node) {
    if (!node) return null;
    return {
      id: node.id,
      val: node.val,
      left: cloneTree(node.left),
      right: cloneTree(node.right),
      x: node.x,
      y: node.y
    };
  }

  function cloneBalls(arr) {
    return arr.map((b) => ({ ...b }));
  }

  /* ==================== UNDO ĐẦY ĐỦ (CÂY + KHAY BÓNG + DÃY SỐ) ==================== */
  function pushUndo() {
    undoStack.push({
      tree: cloneTree(rootNode),
      poolBalls: cloneBalls(poolBalls),
      answerBalls: cloneBalls(answerBalls),
      arrayText: arrayInput.value
    });
    if (undoStack.length > 35) undoStack.shift();
    btnUndo.disabled = undoStack.length === 0;
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    stopAllSimulations();
    closeStepPlayer();
    hideNodePopover();

    const prev = undoStack.pop();
    rootNode = prev.tree;
    poolBalls = prev.poolBalls;
    answerBalls = prev.answerBalls;
    arrayInput.value = prev.arrayText;
    selectedPoolBallId = null;

    btnUndo.disabled = undoStack.length === 0;
    renderTree(rootNode);
    updateTraversalDisplay();
    renderBallPool();
    renderAnswerZone();
    showToast("Đã hoàn tác (khôi phục cả cây và khay bóng)");
  }

  /* ==================== PHÂN TÍCH DÃY SỐ & ĐỒNG BỘ ==================== */
  function parseNumbersFromString(str, allowNull = false) {
    const raw = str.trim();
    if (!raw) return [];
    return raw
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((item) => {
        if (allowNull && (item.toLowerCase() === "null" || item === "-")) return null;
        const num = Number(item);
        return Number.isFinite(num) ? num : NaN;
      });
  }

  function filterUniqueNumbers(arr) {
    const seen = new Set();
    const unique = [];
    const duplicates = [];
    arr.forEach((v) => {
      if (v === null || Number.isNaN(v)) return;
      if (seen.has(v)) {
        duplicates.push(v);
      } else {
        seen.add(v);
        unique.push(v);
      }
    });
    return { unique, duplicates };
  }

  function getLevelOrderValues(root) {
    if (!root) return [];
    const res = [];
    const q = [root];
    while (q.length > 0) {
      const curr = q.shift();
      res.push(curr.val);
      if (curr.left) q.push(curr.left);
      if (curr.right) q.push(curr.right);
    }
    return res;
  }

  function syncArrayInputFromTree(silent = true) {
    const mode = readModeSelect.value;
    const { nlr, lnr, lrn } = getTraversals(rootNode);
    let vals = [];
    if (mode === "preorder") vals = nlr.map((x) => x.val);
    else if (mode === "postorder") vals = lrn.map((x) => x.val);
    else if (mode === "balanced") vals = lnr.map((x) => x.val);
    else vals = getLevelOrderValues(rootNode);

    arrayInput.value = vals.join(" ");
    if (!silent) showToast("Đã cập nhật ô dãy số theo cây hiện tại");
  }

  /* ==================== THUỘC TÍNH CÂY: CHIỀU CAO, BF, KIỂM TRA BST ==================== */
  function getHeight(node) {
    if (!node) return 0;
    return 1 + Math.max(getHeight(node.left), getHeight(node.right));
  }

  function getBalanceFactor(node) {
    if (!node) return 0;
    return getHeight(node.left) - getHeight(node.right);
  }

  function isValidBST(node, min = -Infinity, max = Infinity) {
    if (!node) return true;
    if (node.val <= min || node.val >= max) return false;
    return isValidBST(node.left, min, node.val) && isValidBST(node.right, node.val, max);
  }

  function findLowestUnbalanced(node) {
    if (!node) return null;
    const leftRes = findLowestUnbalanced(node.left);
    if (leftRes) return leftRes;
    const rightRes = findLowestUnbalanced(node.right);
    if (rightRes) return rightRes;
    if (Math.abs(getBalanceFactor(node)) > 1) return node;
    return null;
  }

  function replaceSubtree(root, targetId, newSubtree) {
    if (!root) return null;
    if (root.id === targetId) return newSubtree;
    root.left = replaceSubtree(root.left, targetId, newSubtree);
    root.right = replaceSubtree(root.right, targetId, newSubtree);
    return root;
  }

  function rotateRight(y) {
    const x = y.left;
    const T2 = x.right;
    x.right = y;
    y.left = T2;
    return x;
  }

  function rotateLeft(x) {
    const y = x.right;
    const T2 = y.left;
    y.left = x;
    x.right = T2;
    return y;
  }

  /* ==================== SINH DANH SÁCH BƯỚC CÂN BẰNG AVL ==================== */
  function appendAVLBalanceSteps(workingRoot, steps, summaryLogs) {
    let currRoot = workingRoot;
    let guard = 0;

    while (guard < 40) {
      const unb = findLowestUnbalanced(currRoot);
      if (!unb) break;

      const bf = getBalanceFactor(unb);
      if (bf > 1) {
        const leftBf = getBalanceFactor(unb.left);
        if (leftBf >= 0) {
          // Trường hợp LL (1 bước xoay)
          const msg = `Mất cân bằng tại nút <strong>${unb.val}</strong> (BF = +${bf}) → <strong>Trường hợp LL</strong>: Xoay phải tại <strong>${unb.val}</strong>.`;
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [unb.id, "unbalanced"],
              [unb.left.id, "successor"]
            ]),
            guidePath: [],
            caption: msg,
            forceShowBf: true
          });

          const rotated = rotateRight(unb);
          currRoot = replaceSubtree(currRoot, unb.id, rotated);
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [rotated.id, "inserted"],
              [unb.id, "compare"]
            ]),
            guidePath: [],
            caption: `Hoàn tất xoay phải tại <strong>${unb.val}</strong> (nút <strong>${rotated.val}</strong> lên thay).`,
            forceShowBf: true
          });
          summaryLogs.push(msg);
        } else {
          // Trường hợp LR (Tách rõ 2 bước xoay!)
          const pivotChild = unb.left;
          const grandChild = pivotChild.right;
          const detectMsg = `Mất cân bằng tại nút <strong>${unb.val}</strong> (BF = +${bf}, con trái BF = ${leftBf}) → <strong>Trường hợp LR</strong> (tách 2 bước xoay).`;
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [unb.id, "unbalanced"],
              [pivotChild.id, "successor"],
              [grandChild.id, "successor"]
            ]),
            guidePath: [],
            caption: detectMsg,
            forceShowBf: true
          });

          // Bước 1/2: Xoay trái tại con trái
          const newLeft = rotateLeft(pivotChild);
          unb.left = newLeft;
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [unb.id, "unbalanced"],
              [newLeft.id, "inserted"],
              [pivotChild.id, "compare"]
            ]),
            guidePath: [],
            caption: `<strong>Bước xoay 1/2 (LR):</strong> Xoay trái tại nút <strong>${pivotChild.val}</strong> → đưa <strong>${newLeft.val}</strong> lên.`,
            forceShowBf: true
          });

          // Bước 2/2: Xoay phải tại nút mất cân bằng
          const rotated = rotateRight(unb);
          currRoot = replaceSubtree(currRoot, unb.id, rotated);
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [rotated.id, "inserted"],
              [unb.id, "compare"]
            ]),
            guidePath: [],
            caption: `<strong>Bước xoay 2/2 (LR):</strong> Xoay phải tại nút <strong>${unb.val}</strong> → cân bằng xong nhánh.`,
            forceShowBf: true
          });
          summaryLogs.push(
            `Mất cân bằng tại <strong>${unb.val}</strong> (BF = +${bf}) → <strong>LR</strong>: Xoay trái tại <strong>${pivotChild.val}</strong>, rồi xoay phải tại <strong>${unb.val}</strong>.`
          );
        }
      } else if (bf < -1) {
        const rightBf = getBalanceFactor(unb.right);
        if (rightBf <= 0) {
          // Trường hợp RR (1 bước xoay)
          const msg = `Mất cân bằng tại nút <strong>${unb.val}</strong> (BF = ${bf}) → <strong>Trường hợp RR</strong>: Xoay trái tại <strong>${unb.val}</strong>.`;
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [unb.id, "unbalanced"],
              [unb.right.id, "successor"]
            ]),
            guidePath: [],
            caption: msg,
            forceShowBf: true
          });

          const rotated = rotateLeft(unb);
          currRoot = replaceSubtree(currRoot, unb.id, rotated);
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [rotated.id, "inserted"],
              [unb.id, "compare"]
            ]),
            guidePath: [],
            caption: `Hoàn tất xoay trái tại <strong>${unb.val}</strong> (nút <strong>${rotated.val}</strong> lên thay).`,
            forceShowBf: true
          });
          summaryLogs.push(msg);
        } else {
          // Trường hợp RL (Tách rõ 2 bước xoay!)
          const pivotChild = unb.right;
          const grandChild = pivotChild.left;
          const detectMsg = `Mất cân bằng tại nút <strong>${unb.val}</strong> (BF = ${bf}, con phải BF = +${rightBf}) → <strong>Trường hợp RL</strong> (tách 2 bước xoay).`;
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [unb.id, "unbalanced"],
              [pivotChild.id, "successor"],
              [grandChild.id, "successor"]
            ]),
            guidePath: [],
            caption: detectMsg,
            forceShowBf: true
          });

          // Bước 1/2: Xoay phải tại con phải
          const newRight = rotateRight(pivotChild);
          unb.right = newRight;
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [unb.id, "unbalanced"],
              [newRight.id, "inserted"],
              [pivotChild.id, "compare"]
            ]),
            guidePath: [],
            caption: `<strong>Bước xoay 1/2 (RL):</strong> Xoay phải tại nút <strong>${pivotChild.val}</strong> → đưa <strong>${newRight.val}</strong> lên.`,
            forceShowBf: true
          });

          // Bước 2/2: Xoay trái tại nút mất cân bằng
          const rotated = rotateLeft(unb);
          currRoot = replaceSubtree(currRoot, unb.id, rotated);
          steps.push({
            tree: cloneTree(currRoot),
            roles: new Map([
              [rotated.id, "inserted"],
              [unb.id, "compare"]
            ]),
            guidePath: [],
            caption: `<strong>Bước xoay 2/2 (RL):</strong> Xoay trái tại nút <strong>${unb.val}</strong> → cân bằng xong nhánh.`,
            forceShowBf: true
          });
          summaryLogs.push(
            `Mất cân bằng tại <strong>${unb.val}</strong> (BF = ${bf}) → <strong>RL</strong>: Xoay phải tại <strong>${pivotChild.val}</strong>, rồi xoay trái tại <strong>${unb.val}</strong>.`
          );
        }
      }
      guard++;
    }

    return currRoot;
  }

  /* ==================== 1. THÊM NÚT TỪ THANH CÔNG CỤ (CHẠY TỪNG BƯỚC) ==================== */
  function insertValuesWithSteps(valuesToInsert) {
    stopAllSimulations();
    hideNodePopover();

    const beforeSnap = cloneTree(rootNode);
    let workingRoot = cloneTree(rootNode);
    const steps = [];
    const summaryLogs = [];

    valuesToInsert.forEach((val) => {
      if (!workingRoot) {
        workingRoot = createNode(val);
        steps.push({
          tree: cloneTree(workingRoot),
          roles: new Map([[workingRoot.id, "inserted"]]),
          guidePath: [],
          caption: `Cây đang trống → Chèn <strong>${val}</strong> làm nút gốc (Root).`,
          forceShowBf: treeType === "avl"
        });
        summaryLogs.push(`Chèn <strong>${val}</strong> làm gốc mới.`);
        return;
      }

      let curr = workingRoot;
      while (curr) {
        if (val === curr.val) {
          steps.push({
            tree: cloneTree(workingRoot),
            roles: new Map([[curr.id, "delete"]]),
            guidePath: [],
            caption: `<strong>${val} == ${curr.val}</strong> → Giá trị <strong>${val}</strong> đã tồn tại trên cây, bỏ qua!`,
            forceShowBf: treeType === "avl"
          });
          summaryLogs.push(`Bỏ qua <strong>${val}</strong> vì đã tồn tại.`);
          return;
        } else if (val < curr.val) {
          if (curr.left) {
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[curr.id, "compare"]]),
              guidePath: [],
              caption: `<strong>${val} &lt; ${curr.val}</strong> → đi sang nhánh trái (tới <strong>${curr.left.val}</strong>).`,
              forceShowBf: treeType === "avl"
            });
            curr = curr.left;
          } else {
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[curr.id, "compare"]]),
              guidePath: [],
              caption: `<strong>${val} &lt; ${curr.val}</strong> → nhánh trái trống, chèn <strong>${val}</strong> vào bên trái <strong>${curr.val}</strong>.`,
              forceShowBf: treeType === "avl"
            });
            const newNode = createNode(val);
            curr.left = newNode;
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[newNode.id, "inserted"]]),
              guidePath: [],
              caption: `Đã chèn nút <strong>${val}</strong> vào bên trái nút <strong>${curr.val}</strong>.`,
              forceShowBf: treeType === "avl"
            });
            summaryLogs.push(`Chèn <strong>${val}</strong> vào bên trái <strong>${curr.val}</strong>.`);
            break;
          }
        } else {
          if (curr.right) {
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[curr.id, "compare"]]),
              guidePath: [],
              caption: `<strong>${val} &gt; ${curr.val}</strong> → đi sang nhánh phải (tới <strong>${curr.right.val}</strong>).`,
              forceShowBf: treeType === "avl"
            });
            curr = curr.right;
          } else {
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[curr.id, "compare"]]),
              guidePath: [],
              caption: `<strong>${val} &gt; ${curr.val}</strong> → nhánh phải trống, chèn <strong>${val}</strong> vào bên phải <strong>${curr.val}</strong>.`,
              forceShowBf: treeType === "avl"
            });
            const newNode = createNode(val);
            curr.right = newNode;
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[newNode.id, "inserted"]]),
              guidePath: [],
              caption: `Đã chèn nút <strong>${val}</strong> vào bên phải nút <strong>${curr.val}</strong>.`,
              forceShowBf: treeType === "avl"
            });
            summaryLogs.push(`Chèn <strong>${val}</strong> vào bên phải <strong>${curr.val}</strong>.`);
            break;
          }
        }
      }

      if (treeType === "avl") {
        workingRoot = appendAVLBalanceSteps(workingRoot, steps, summaryLogs);
      }
    });

    pushUndo();
    rootNode = workingRoot;
    syncArrayInputFromTree(true);
    updateTraversalDisplay();
    appendHistoryEntry(`Thêm nút: ${valuesToInsert.join(", ")}`, summaryLogs);

    launchStepPlayer({
      title: `Thêm nút ${valuesToInsert.join(", ")}`,
      beforeTree: beforeSnap,
      afterTree: cloneTree(rootNode),
      steps
    });
  }

  /* ==================== 2. XÓA NÚT & DỰ BÁO TRƯỚC KHI XÓA ==================== */
  function findNodeAndParentById(root, targetId, parent = null) {
    if (!root) return null;
    if (root.id === targetId) return { node: root, parent };
    return (
      findNodeAndParentById(root.left, targetId, root) ||
      findNodeAndParentById(root.right, targetId, root)
    );
  }

  function analyzeDeletePreview(targetNode, parentNode) {
    const strategy = deleteStrategySelect.value;
    if (!targetNode.left && !targetNode.right) {
      return `Nút <strong>${targetNode.val}</strong> là nút lá (0 con) → <strong>TH1</strong>: Xóa trực tiếp.`;
    }
    if (!targetNode.left || !targetNode.right) {
      const child = targetNode.left || targetNode.right;
      if (!parentNode) {
        return `Nút gốc <strong>${targetNode.val}</strong> có 1 con (${child.val}) → <strong>TH2</strong>: Đưa <strong>${child.val}</strong> lên làm gốc mới.`;
      }
      return `Nút <strong>${targetNode.val}</strong> có 1 con (${child.val}) → <strong>TH2</strong>: Nối cha (${parentNode.val}) với <strong>${child.val}</strong>.`;
    }
    if (strategy === "successor") {
      let succ = targetNode.right;
      while (succ.left) succ = succ.left;
      return `Nút <strong>${targetNode.val}</strong> có 2 con → <strong>TH3</strong>: Thế mạng là <strong>${succ.val}</strong> (nhỏ nhất cây con phải).`;
    } else {
      let pred = targetNode.left;
      while (pred.right) pred = pred.right;
      return `Nút <strong>${targetNode.val}</strong> có 2 con → <strong>TH3</strong>: Thế mạng là <strong>${pred.val}</strong> (lớn nhất cây con trái).`;
    }
  }

  function openNodeActionPopover(node, clientX, clientY) {
    if (!rootNode) return;
    const found = findNodeAndParentById(rootNode, node.id);
    if (!found) return;

    selectedNodeForAction = found;
    nodePopoverTitle.textContent = `Nút ${found.node.val}`;
    nodePopoverDesc.innerHTML = analyzeDeletePreview(found.node, found.parent);

    if (!isValidBST(rootNode)) {
      nodePopoverWarn.classList.remove("hidden");
    } else {
      nodePopoverWarn.classList.add("hidden");
    }

    nodeActionPopover.classList.remove("hidden");

    const stageRect = canvasStage.getBoundingClientRect();
    const popW = 235;
    const popH = nodeActionPopover.offsetHeight || 130;
    let left = clientX - stageRect.left + 12;
    let top = clientY - stageRect.top - 10;

    if (left + popW > stageRect.width - 10) {
      left = Math.max(10, clientX - stageRect.left - popW - 12);
    }
    if (top + popH > stageRect.height - 10) {
      top = Math.max(10, stageRect.height - popH - 12);
    }

    nodeActionPopover.style.left = `${left}px`;
    nodeActionPopover.style.top = `${top}px`;
  }

  function hideNodePopover() {
    selectedNodeForAction = null;
    nodeActionPopover.classList.add("hidden");
  }

  function deleteNodeWithSteps(targetId) {
    if (!rootNode) return;
    const found = findNodeAndParentById(rootNode, targetId);
    if (!found) return;

    stopAllSimulations();
    hideNodePopover();

    const beforeSnap = cloneTree(rootNode);
    let workingRoot = cloneTree(rootNode);
    const workingFound = findNodeAndParentById(workingRoot, targetId);
    const { node: target, parent } = workingFound;
    const deletedVal = target.val;
    const bstValid = isValidBST(workingRoot);
    const warnSuffix = bstValid ? "" : " <em>(Lưu ý: Cây chưa đúng thứ tự BST)</em>";

    const steps = [];
    const summaryLogs = [];

    if (!target.left && !target.right) {
      // TH1: Nút lá (0 con)
      const cap1 = `Xác định <strong>TH1 (Nút lá - 0 con)</strong>: Nút <strong>${deletedVal}</strong> sẽ bị xóa trực tiếp.${warnSuffix}`;
      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([[target.id, "fading"]]),
        guidePath: [],
        caption: cap1,
        forceShowBf: treeType === "avl"
      });

      if (!parent) {
        workingRoot = null;
      } else if (parent.left && parent.left.id === target.id) {
        parent.left = null;
      } else {
        parent.right = null;
      }

      steps.push({
        tree: cloneTree(workingRoot),
        roles: parent ? new Map([[parent.id, "inserted"]]) : new Map(),
        guidePath: [],
        caption: `Đã gỡ bỏ nút lá <strong>${deletedVal}</strong> khỏi cây.`,
        forceShowBf: treeType === "avl"
      });
      summaryLogs.push(`TH1 (0 con): Xóa trực tiếp nút lá <strong>${deletedVal}</strong>.`);
    } else if (!target.left || !target.right) {
      // TH2: Nút có 1 con
      const child = target.left || target.right;
      const sideText = target.left ? "con trái" : "con phải";
      const linkDesc = !parent
        ? `Đưa nút con duy nhất <strong>${child.val}</strong> lên làm gốc mới.`
        : `Nối nút cha <strong>${parent.val}</strong> trực tiếp với nút con <strong>${child.val}</strong>.`;

      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([
          [target.id, "fading"],
          [child.id, "successor"]
        ]),
        guidePath: [target.id, child.id],
        caption: `Xác định <strong>TH2 (Nút có 1 ${sideText} là ${child.val})</strong>: ${linkDesc}${warnSuffix}`,
        forceShowBf: treeType === "avl"
      });

      if (!parent) {
        workingRoot = child;
      } else if (parent.left && parent.left.id === target.id) {
        parent.left = child;
      } else {
        parent.right = child;
      }

      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([[child.id, "inserted"]]),
        guidePath: [],
        caption: `Đã xóa <strong>${deletedVal}</strong>; nút <strong>${child.val}</strong> thế chỗ thành công.`,
        forceShowBf: treeType === "avl"
      });
      summaryLogs.push(`TH2 (1 con): Xóa <strong>${deletedVal}</strong>, ${linkDesc.toLowerCase()}`);
    } else {
      // TH3: Nút có 2 con
      const strategy = deleteStrategySelect.value;
      const pathIds = [target.id];
      let repParent = target;
      let rep = null;
      let repLabel = "";

      if (strategy === "successor") {
        rep = target.right;
        pathIds.push(rep.id);
        while (rep.left) {
          repParent = rep;
          rep = rep.left;
          pathIds.push(rep.id);
        }
        repLabel = "nhỏ nhất cây con phải";
      } else {
        rep = target.left;
        pathIds.push(rep.id);
        while (rep.right) {
          repParent = rep;
          rep = rep.right;
          pathIds.push(rep.id);
        }
        repLabel = "lớn nhất cây con trái";
      }

      const repVal = rep.val;
      const repHasChild = Boolean(rep.left || rep.right);
      const subCaseDesc = !repHasChild
        ? "TH1 (Nút lá - 0 con)"
        : `TH2 (Nút có 1 con là ${(rep.left || rep.right).val})`;

      // Bước 1: Xác định TH3
      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([[target.id, "delete"]]),
        guidePath: [],
        caption: `Xác định <strong>TH3 (Nút ${deletedVal} có đủ 2 con)</strong>: Cần tìm nút thế mạng.${warnSuffix}`,
        forceShowBf: treeType === "avl"
      });

      // Bước 2: Tìm nút thế mạng & vẽ đường đi
      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([
          [target.id, "delete"],
          [rep.id, "successor"]
        ]),
        guidePath: pathIds,
        caption: `Tìm nút thế mạng: <strong>${repVal}</strong> (<em>${repLabel}</em>).`,
        forceShowBf: treeType === "avl"
      });

      // Bước 3: Đổi giá trị lên thay chỗ
      target.val = repVal;
      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([
          [target.id, "inserted"],
          [rep.id, "successor"]
        ]),
        guidePath: [],
        caption: `Đổi giá trị: Chép <strong>${repVal}</strong> lên thay vị trí cũ của <strong>${deletedVal}</strong>.`,
        forceShowBf: treeType === "avl"
      });

      // Bước 4: Nút thế mạng cũ mờ dần chuẩn bị xóa
      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([
          [target.id, "compare"],
          [rep.id, "fading"]
        ]),
        guidePath: [],
        caption: `Xóa nút thế mạng <strong>${repVal}</strong> ở vị trí cũ → Rơi vào <strong>${subCaseDesc}</strong>.`,
        forceShowBf: treeType === "avl"
      });

      // Bước 5: Gỡ bỏ nút thế mạng cũ
      if (strategy === "successor") {
        if (repParent === target) repParent.right = rep.right;
        else repParent.left = rep.right;
      } else {
        if (repParent === target) repParent.left = rep.left;
        else repParent.right = rep.left;
      }

      steps.push({
        tree: cloneTree(workingRoot),
        roles: new Map([[target.id, "inserted"]]),
        guidePath: [],
        caption: `Đã gỡ bỏ nút thế mạng ở vị trí cũ, hoàn tất xóa <strong>${deletedVal}</strong>.`,
        forceShowBf: treeType === "avl"
      });

      summaryLogs.push(
        `TH3 (2 con): Thay <strong>${deletedVal}</strong> bằng <strong>${repVal}</strong> (${repLabel}), sau đó xóa nút thế mạng theo ${subCaseDesc}.`
      );
    }

    // Nếu đang ở chế độ AVL, chạy tiếp các bước cân bằng sau xóa
    if (treeType === "avl" && workingRoot) {
      workingRoot = appendAVLBalanceSteps(workingRoot, steps, summaryLogs);
    }

    pushUndo();
    rootNode = workingRoot;
    syncArrayInputFromTree(true);
    updateTraversalDisplay();
    appendHistoryEntry(`Xóa nút ${deletedVal}`, summaryLogs);

    launchStepPlayer({
      title: `Xóa nút ${deletedVal}`,
      beforeTree: beforeSnap,
      afterTree: cloneTree(rootNode),
      steps
    });
  }

  /* ==================== 3. CÂN BẰNG CÂY HIỆN TẠI ==================== */
  function executeBalanceCurrentTree() {
    if (!rootNode) {
      showToast("Cây đang trống, chưa có gì để cân bằng!");
      return;
    }
    stopAllSimulations();
    hideNodePopover();

    const runBalance = () => {
      const beforeSnap = cloneTree(rootNode);
      const steps = [];
      const summaryLogs = [];
      let workingRoot = cloneTree(rootNode);

      if (!isValidBST(workingRoot) || balanceStrategySelect.value === "rebuild") {
        // Dựng lại từ đầu theo chuẩn AVL
        const vals = getLevelOrderValues(workingRoot);
        const { unique } = filterUniqueNumbers(vals);
        workingRoot = null;

        unique.forEach((val) => {
          if (!workingRoot) {
            workingRoot = createNode(val);
            steps.push({
              tree: cloneTree(workingRoot),
              roles: new Map([[workingRoot.id, "inserted"]]),
              guidePath: [],
              caption: `Chèn <strong>${val}</strong> làm gốc của cây AVL mới.`,
              forceShowBf: true
            });
            return;
          }
          let curr = workingRoot;
          while (curr) {
            if (val < curr.val) {
              if (curr.left) curr = curr.left;
              else {
                const n = createNode(val);
                curr.left = n;
                steps.push({
                  tree: cloneTree(workingRoot),
                  roles: new Map([[n.id, "inserted"]]),
                  guidePath: [],
                  caption: `Chèn <strong>${val}</strong> vào bên trái <strong>${curr.val}</strong>.`,
                  forceShowBf: true
                });
                break;
              }
            } else if (val > curr.val) {
              if (curr.right) curr = curr.right;
              else {
                const n = createNode(val);
                curr.right = n;
                steps.push({
                  tree: cloneTree(workingRoot),
                  roles: new Map([[n.id, "inserted"]]),
                  guidePath: [],
                  caption: `Chèn <strong>${val}</strong> vào bên phải <strong>${curr.val}</strong>.`,
                  forceShowBf: true
                });
                break;
              }
            } else {
              break;
            }
          }
          workingRoot = appendAVLBalanceSteps(workingRoot, steps, summaryLogs);
        });

        pushUndo();
        rootNode = workingRoot;
        syncArrayInputFromTree(true);
        updateTraversalDisplay();
        appendHistoryEntry(
          "Dựng lại cây chuẩn AVL",
          summaryLogs.length ? summaryLogs : ["Đã sắp xếp và cân bằng cây theo chuẩn AVL."]
        );

        launchStepPlayer({
          title: "Cân bằng lại theo chuẩn AVL",
          beforeTree: beforeSnap,
          afterTree: cloneTree(rootNode),
          steps
        });
      } else {
        // Xoay AVL tại chỗ (Bottom-up)
        workingRoot = appendAVLBalanceSteps(workingRoot, steps, summaryLogs);

        // P3: Nếu cây đã cân bằng sẵn thì KHÔNG pushUndo() rác
        if (steps.length === 0) {
          showToast("Cây hiện tại đã đạt chuẩn cân bằng AVL (BF ∈ {-1, 0, +1})!");
          return;
        }

        pushUndo();
        rootNode = workingRoot;
        syncArrayInputFromTree(true);
        updateTraversalDisplay();
        appendHistoryEntry("Cân bằng cây (Xoay AVL)", summaryLogs);

        launchStepPlayer({
          title: "Cân bằng cây AVL",
          beforeTree: beforeSnap,
          afterTree: cloneTree(rootNode),
          steps
        });
      }
    };

    // P1: Nếu cây lắp tay sai thứ tự BST -> hỏi xác nhận trước khi tái cấu trúc
    if (!isValidBST(rootNode)) {
      showConfirmDialog(
        "Cây chưa đúng thứ tự BST",
        "Cây hiện tại chưa tuân theo quy tắc BST (Trái < Gốc < Phải). Bạn có muốn sắp xếp lại các khóa và dựng thành cây AVL cân bằng không?",
        runBalance
      );
    } else {
      runBalance();
    }
  }

  /* ==================== TRÌNH PHÁT TỪNG BƯỚC (STEP PLAYER) ==================== */
  function launchStepPlayer({ title, beforeTree, afterTree, steps }) {
    if (!steps || steps.length === 0) {
      renderTree(rootNode);
      return;
    }
    stepOpTitle = title;
    beforeOpSnapshot = beforeTree;
    afterOpSnapshot = afterTree;
    stepSequence = steps;
    currentStepIdx = 0;
    viewingBefore = false;

    btnToggleBeforeAfter.textContent = "Xem Trước";
    stepPlayerCard.classList.remove("hidden");
    renderCurrentStep();
  }

  function renderCurrentStep() {
    if (stepSequence.length === 0) return;
    const step = stepSequence[currentStepIdx];
    stepOpTitleEl.textContent = stepOpTitle;
    stepCounterEl.textContent = `Bước ${currentStepIdx + 1} / ${stepSequence.length}`;
    stepCaptionEl.innerHTML = step.caption;

    btnStepPrev.disabled = currentStepIdx === 0;
    btnStepNext.disabled = currentStepIdx === stepSequence.length - 1;

    renderTree(step.tree, {
      roles: step.roles,
      guidePath: step.guidePath,
      forceShowBf: step.forceShowBf
    });
  }

  function stopAutoPlay() {
    if (autoPlayTimer) {
      clearInterval(autoPlayTimer);
      autoPlayTimer = null;
    }
    btnStepAuto.textContent = "Tự chạy";
  }

  function closeStepPlayer() {
    stopAutoPlay();
    stepSequence = [];
    stepPlayerCard.classList.add("hidden");
    renderTree(rootNode);
  }

  btnStepPrev.addEventListener("click", () => {
    stopAutoPlay();
    if (currentStepIdx > 0) {
      currentStepIdx--;
      viewingBefore = false;
      btnToggleBeforeAfter.textContent = "Xem Trước";
      renderCurrentStep();
    }
  });

  btnStepNext.addEventListener("click", () => {
    stopAutoPlay();
    if (currentStepIdx < stepSequence.length - 1) {
      currentStepIdx++;
      viewingBefore = false;
      btnToggleBeforeAfter.textContent = "Xem Trước";
      renderCurrentStep();
    }
  });

  btnStepAuto.addEventListener("click", () => {
    if (autoPlayTimer) {
      stopAutoPlay();
      return;
    }
    if (currentStepIdx >= stepSequence.length - 1) {
      currentStepIdx = 0;
      renderCurrentStep();
    }
    btnStepAuto.textContent = "Tạm dừng";
    autoPlayTimer = setInterval(() => {
      if (currentStepIdx < stepSequence.length - 1) {
        currentStepIdx++;
        renderCurrentStep();
      } else {
        stopAutoPlay();
      }
    }, 1150);
  });

  btnStepSkip.addEventListener("click", () => {
    stopAutoPlay();
    currentStepIdx = stepSequence.length - 1;
    viewingBefore = false;
    btnToggleBeforeAfter.textContent = "Xem Trước";
    renderCurrentStep();
  });

  btnToggleBeforeAfter.addEventListener("click", () => {
    stopAutoPlay();
    if (!afterOpSnapshot) return;
    viewingBefore = !viewingBefore;
    if (viewingBefore) {
      btnToggleBeforeAfter.textContent = "Xem Sau";
      stepCounterEl.textContent = "TRƯỚC thao tác";
      stepCaptionEl.innerHTML = "Đang xem lại trạng thái cây <strong>TRƯỚC</strong> khi thực hiện thao tác.";
      renderTree(beforeOpSnapshot);
    } else {
      btnToggleBeforeAfter.textContent = "Xem Trước";
      renderCurrentStep();
    }
  });

  btnClosePlayer.addEventListener("click", closeStepPlayer);

  /* ==================== LỊCH SỬ THAO TÁC ==================== */
  function appendHistoryEntry(title, stepsList) {
    const empty = historyList.querySelector(".log-empty");
    if (empty) empty.remove();

    const entry = document.createElement("div");
    entry.className = "log-entry";

    const t = document.createElement("div");
    t.className = "log-entry-title";
    t.textContent = title;
    entry.appendChild(t);

    const ul = document.createElement("ul");
    stepsList.forEach((html) => {
      const li = document.createElement("li");
      li.innerHTML = html;
      ul.appendChild(li);
    });
    entry.appendChild(ul);
    historyList.prepend(entry);
  }

  btnToggleHistory.addEventListener("click", () => {
    historyDrawer.classList.toggle("hidden");
  });

  btnCloseHistory.addEventListener("click", () => {
    historyDrawer.classList.add("hidden");
  });

  btnClearHistory.addEventListener("click", () => {
    historyList.innerHTML = '<div class="log-empty">Chưa có thao tác nào được ghi lại.</div>';
  });

  /* ==================== DỰNG CÂY TỪ SIDEBAR ==================== */
  function insertBSTBasic(root, val) {
    if (!root) return createNode(val);
    if (val < root.val) root.left = insertBSTBasic(root.left, val);
    else if (val > root.val) root.right = insertBSTBasic(root.right, val);
    return root;
  }

  function insertAVLBasic(root, val) {
    if (!root) return createNode(val);
    if (val < root.val) root.left = insertAVLBasic(root.left, val);
    else if (val > root.val) root.right = insertAVLBasic(root.right, val);
    else return root;

    const bf = getBalanceFactor(root);
    if (bf > 1 && val < root.left.val) return rotateRight(root);
    if (bf < -1 && val > root.right.val) return rotateLeft(root);
    if (bf > 1 && val > root.left.val) {
      root.left = rotateLeft(root.left);
      return rotateRight(root);
    }
    if (bf < -1 && val < root.right.val) {
      root.right = rotateRight(root.right);
      return rotateLeft(root);
    }
    return root;
  }

  function buildFromPreorderBST(arr) {
    let idx = 0;
    function helper(min, max) {
      if (idx >= arr.length) return null;
      const val = arr[idx];
      if (val <= min || val >= max) return null;
      idx++;
      const node = createNode(val);
      node.left = helper(min, val);
      node.right = helper(val, max);
      return node;
    }
    const tree = helper(-Infinity, Infinity);
    if (idx !== arr.length) {
      throw new Error("Dãy số không phải thứ tự duyệt NLR hợp lệ của một cây BST!");
    }
    return tree;
  }

  function buildFromPostorderBST(arr) {
    let idx = arr.length - 1;
    function helper(min, max) {
      if (idx < 0) return null;
      const val = arr[idx];
      if (val <= min || val >= max) return null;
      idx--;
      const node = createNode(val);
      node.right = helper(val, max);
      node.left = helper(min, val);
      return node;
    }
    const tree = helper(-Infinity, Infinity);
    if (idx >= 0) {
      throw new Error("Dãy số không phải thứ tự duyệt LRN hợp lệ của một cây BST!");
    }
    return tree;
  }

  function buildBalancedBST(arr) {
    const sorted = [...arr].sort((a, b) => a - b);
    function helper(lo, hi) {
      if (lo > hi) return null;
      const mid = Math.floor((lo + hi) / 2);
      const node = createNode(sorted[mid]);
      node.left = helper(lo, mid - 1);
      node.right = helper(mid + 1, hi);
      return node;
    }
    return helper(0, sorted.length - 1);
  }

  function buildLevelOrder(arr) {
    if (arr.length === 0 || arr[0] === null) return null;
    const root = createNode(arr[0]);
    const queue = [root];
    let i = 1;
    while (queue.length > 0 && i < arr.length) {
      const curr = queue.shift();
      if (i < arr.length && arr[i] !== null) {
        curr.left = createNode(arr[i]);
        queue.push(curr.left);
      }
      i++;
      if (i < arr.length && arr[i] !== null) {
        curr.right = createNode(arr[i]);
        queue.push(curr.right);
      }
      i++;
    }
    return root;
  }

  function buildTreeFromSidebar(centerAfter = true) {
    stopAllSimulations();
    closeStepPlayer();
    hideNodePopover();

    const mode = readModeSelect.value;
    const parsed = parseNumbersFromString(arrayInput.value, mode === "levelorder");
    if (parsed.length === 0) {
      showToast("Vui lòng nhập dãy số trước!");
      return;
    }
    if (parsed.some((v) => Number.isNaN(v))) {
      showToast("Dãy số chứa ký tự không hợp lệ!");
      return;
    }

    try {
      let nextRoot = null;
      let dupNotice = "";

      if (mode === "levelorder") {
        nextRoot = buildLevelOrder(parsed);
      } else {
        const { unique, duplicates } = filterUniqueNumbers(parsed);
        if (duplicates.length > 0) {
          dupNotice = ` (Đã lọc ${duplicates.length} số trùng: ${Array.from(new Set(duplicates)).join(", ")})`;
        }

        if (mode === "insert") {
          unique.forEach((v) => {
            nextRoot = treeType === "avl" ? insertAVLBasic(nextRoot, v) : insertBSTBasic(nextRoot, v);
          });
        } else if (mode === "preorder") {
          nextRoot = buildFromPreorderBST(unique);
        } else if (mode === "postorder") {
          nextRoot = buildFromPostorderBST(unique);
        } else if (mode === "balanced") {
          nextRoot = buildBalancedBST(unique);
        }
      }

      pushUndo();
      rootNode = nextRoot;
      renderTree(rootNode);
      updateTraversalDisplay();
      if (centerAfter) centerTree();

      if (dupNotice) {
        showToast(`Đã dựng cây${dupNotice}`);
      }
      closeMobileSidebar();
    } catch (err) {
      showToast(err.message);
    }
  }

  /* ==================== VẼ CÂY SVG GIỮ NGUYÊN PHẦN TỬ (SMOOTH TRANSITIONS) ==================== */
  const NODE_RADIUS = 20;
  const LEVEL_GAP_Y = 68;
  const MIN_SLOT_X = 50;

  function computeLayout(root) {
    if (!root) return;
    let cursor = 0;
    function assignPos(node, depth) {
      if (!node) return;
      assignPos(node.left, depth + 1);
      node.x = cursor * MIN_SLOT_X;
      node.y = depth * LEVEL_GAP_Y;
      cursor++;
      assignPos(node.right, depth + 1);
    }
    assignPos(root, 0);

    const rootOffsetX = root.x;
    function shiftX(node) {
      if (!node) return;
      node.x -= rootOffsetX;
      shiftX(node.left);
      shiftX(node.right);
    }
    shiftX(root);
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function renderTree(treeToDraw, options = {}) {
    const roles = options.roles || new Map();
    const guidePath = options.guidePath || [];
    const displayBf = showBalanceFactor || Boolean(options.forceShowBf);

    dropzonesLayer.innerHTML = "";
    guidePathLayer.innerHTML = "";

    if (!treeToDraw) {
      edgesLayer.innerHTML = "";
      nodesLayer.innerHTML = "";
      prevNodeCoords.clear();
      prevEdgeCoords.clear();
      emptyCanvasHint.classList.remove("hidden");
      if (showDropSlots || practiceOpen) {
        renderRootDropZone();
      }
      return;
    }

    emptyCanvasHint.classList.add("hidden");
    computeLayout(treeToDraw);

    const activeNodeMap = new Map();
    const targetEdges = new Map();

    function collectTreeItems(node) {
      if (!node) return;
      activeNodeMap.set(node.id, node);
      if (node.left) {
        targetEdges.set(`${node.id}->${node.left.id}`, {
          x1: node.x,
          y1: node.y,
          x2: node.left.x,
          y2: node.left.y
        });
        collectTreeItems(node.left);
      }
      if (node.right) {
        targetEdges.set(`${node.id}->${node.right.id}`, {
          x1: node.x,
          y1: node.y,
          x2: node.right.x,
          y2: node.right.y
        });
        collectTreeItems(node.right);
      }
    }
    collectTreeItems(treeToDraw);

    // 1. Cập nhật & nội suy mượt các cạnh nối
    const existingEdgeEls = new Map();
    edgesLayer.querySelectorAll("line[data-edge-key]").forEach((line) => {
      existingEdgeEls.set(line.getAttribute("data-edge-key"), line);
    });

    existingEdgeEls.forEach((line, key) => {
      if (!targetEdges.has(key)) {
        line.remove();
        prevEdgeCoords.delete(key);
      }
    });

    const edgeTransitions = [];
    targetEdges.forEach((to, key) => {
      let line = existingEdgeEls.get(key);
      if (!line) {
        line = createSvgEl("line", {
          "data-edge-key": key,
          class: "tree-edge",
          x1: to.x1,
          y1: to.y1,
          x2: to.x2,
          y2: to.y2
        });
        edgesLayer.appendChild(line);
        prevEdgeCoords.set(key, { ...to });
      } else {
        const from = prevEdgeCoords.get(key) || { ...to };
        edgeTransitions.push({ line, key, from, to });
      }
    });

    if (edgeAnimFrame) cancelAnimationFrame(edgeAnimFrame);
    if (edgeTransitions.length > 0) {
      const duration = 420;
      const startTime = performance.now();
      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

      const animateEdges = (now) => {
        const rawT = Math.min(1, (now - startTime) / duration);
        const t = easeOutCubic(rawT);
        edgeTransitions.forEach(({ line, key, from, to }) => {
          const cx1 = from.x1 + (to.x1 - from.x1) * t;
          const cy1 = from.y1 + (to.y1 - from.y1) * t;
          const cx2 = from.x2 + (to.x2 - from.x2) * t;
          const cy2 = from.y2 + (to.y2 - from.y2) * t;
          line.setAttribute("x1", cx1);
          line.setAttribute("y1", cy1);
          line.setAttribute("x2", cx2);
          line.setAttribute("y2", cy2);
          if (rawT >= 1) {
            prevEdgeCoords.set(key, { ...to });
          }
        });
        if (rawT < 1) {
          edgeAnimFrame = requestAnimationFrame(animateEdges);
        }
      };
      edgeAnimFrame = requestAnimationFrame(animateEdges);
    }

    // 2. Vẽ đường chỉ dẫn thế mạng (nếu có)
    if (guidePath.length >= 2) {
      const pts = guidePath
        .map((id) => activeNodeMap.get(id))
        .filter(Boolean)
        .map((n) => `${n.x},${n.y}`)
        .join(" ");
      if (pts) {
        guidePathLayer.appendChild(
          createSvgEl("polyline", {
            points: pts,
            class: "guide-path-line"
          })
        );
      }
    }

    // 3. Vẽ khe lắp tay L / R (khi chế độ Luyện tập hoặc tùy chọn bật)
    if ((showDropSlots || practiceOpen) && stepSequence.length === 0) {
      function drawSlots(node) {
        if (!node) return;
        const offsetX = 34;
        const offsetY = 52;
        if (!node.left) {
          createChildDropSlot(node, "left", node.x - offsetX, node.y + offsetY, "L");
        } else {
          drawSlots(node.left);
        }
        if (!node.right) {
          createChildDropSlot(node, "right", node.x + offsetX, node.y + offsetY, "R");
        } else {
          drawSlots(node.right);
        }
      }
      drawSlots(treeToDraw);
    }

    // 4. Cập nhật các nút SVG tại chỗ (giữ nguyên DOM node theo node.id để trượt mượt)
    const existingNodeGroups = new Map();
    nodesLayer.querySelectorAll("g[data-node-id]").forEach((g) => {
      existingNodeGroups.set(g.getAttribute("data-node-id"), g);
    });

    existingNodeGroups.forEach((g, id) => {
      if (!activeNodeMap.has(id)) {
        g.remove();
        prevNodeCoords.delete(id);
      }
    });

    activeNodeMap.forEach((node, id) => {
      let g = existingNodeGroups.get(id);
      const role = roles.get(id) || "";
      const roleClass = role ? ` role-${role}` : "";

      if (!g) {
        g = createSvgEl("g", {
          class: `tree-node-group${roleClass}`,
          "data-node-id": id
        });
        g.style.transform = `translate(${node.x}px, ${node.y}px)`;

        const circle = createSvgEl("circle", {
          r: NODE_RADIUS,
          class: "tree-node-circle"
        });
        const text = createSvgEl("text", {
          class: "tree-node-text"
        });

        g.appendChild(circle);
        g.appendChild(text);
        nodesLayer.appendChild(g);
      } else {
        g.setAttribute("class", `tree-node-group${roleClass}`);
        // Trượt mượt tới tọa độ mới
        requestAnimationFrame(() => {
          g.style.transform = `translate(${node.x}px, ${node.y}px)`;
        });
      }

      prevNodeCoords.set(id, { x: node.x, y: node.y });

      // Cập nhật giá trị văn bản
      const textEl = g.querySelector(".tree-node-text");
      if (textEl) textEl.textContent = node.val;

      // Cập nhật nhãn BF
      const oldBadgeRect = g.querySelector(".bf-badge-rect");
      const oldBadgeText = g.querySelector(".bf-badge-text");
      if (oldBadgeRect) oldBadgeRect.remove();
      if (oldBadgeText) oldBadgeText.remove();

      if (displayBf) {
        const bf = getBalanceFactor(node);
        const isUnb = Math.abs(bf) > 1;
        const bfStr = bf > 0 ? `+${bf}` : `${bf}`;
        const bw = bfStr.length >= 2 ? 22 : 17;

        const rect = createSvgEl("rect", {
          x: 11,
          y: -25,
          width: bw,
          height: 14,
          rx: 4,
          class: `bf-badge-rect${isUnb ? " is-unbalanced" : ""}`
        });
        const lbl = createSvgEl("text", {
          x: 11 + bw / 2,
          y: -18,
          class: `bf-badge-text${isUnb ? " is-unbalanced" : ""}`
        });
        lbl.textContent = bfStr;
        g.appendChild(rect);
        g.appendChild(lbl);
      }

      // Gắn sự kiện click mở menu Xóa / Hủy
      g.onclick = (e) => {
        e.stopPropagation();
        if (stepSequence.length > 0) {
          showToast("Hãy đóng hoặc bấm Bỏ qua trình phát bước trước khi thao tác tiếp.");
          return;
        }
        openNodeActionPopover(node, e.clientX, e.clientY);
      };
    });
  }

  function renderRootDropZone() {
    const g = createSvgEl("g", {
      class: "drop-slot-group",
      "data-drop-side": "root",
      style: "transform: translate(0px, 0px)"
    });
    const circle = createSvgEl("circle", { r: 22, class: "drop-slot-circle" });
    const label = createSvgEl("text", { class: "drop-slot-label" });
    label.textContent = "Root";

    g.appendChild(circle);
    g.appendChild(label);

    g._onDropValue = (val) => {
      pushUndo();
      rootNode = createNode(val);
      syncArrayInputFromTree(true);
      renderTree(rootNode);
      updateTraversalDisplay();
      centerTree();
    };

    g.addEventListener("click", (e) => {
      e.stopPropagation();
      if (selectedPoolBallId !== null) {
        const idx = poolBalls.findIndex((b) => b.id === selectedPoolBallId);
        if (idx !== -1) {
          const val = poolBalls[idx].val;
          poolBalls.splice(idx, 1);
          selectedPoolBallId = null;
          g._onDropValue(val);
          renderBallPool();
        }
      } else {
        showToast("Kéo bóng từ khay dưới vào Root (hoặc chạm chọn bóng trước rồi bấm vào đây)");
      }
    });

    dropzonesLayer.appendChild(g);
  }

  function createChildDropSlot(parentNode, side, x, y, labelText) {
    const g = createSvgEl("g", {
      class: "drop-slot-group",
      "data-drop-side": side,
      style: `transform: translate(${x}px, ${y}px)`
    });

    const guideLine = createSvgEl("line", {
      x1: parentNode.x - x,
      y1: parentNode.y - y,
      x2: 0,
      y2: 0,
      stroke: "#cbd5e1",
      "stroke-width": "1.3",
      "stroke-dasharray": "3 3"
    });
    const circle = createSvgEl("circle", { r: 14, class: "drop-slot-circle" });
    const label = createSvgEl("text", { class: "drop-slot-label" });
    label.textContent = labelText;

    g.appendChild(guideLine);
    g.appendChild(circle);
    g.appendChild(label);

    g._onDropValue = (val) => {
      pushUndo();
      parentNode[side] = createNode(val);
      syncArrayInputFromTree(true);
      renderTree(rootNode);
      updateTraversalDisplay();
      showToast(`Đã gắn ${val} vào nhánh ${side === "left" ? "Trái (L)" : "Phải (R)"} của ${parentNode.val}`);
    };

    g.addEventListener("click", (e) => {
      e.stopPropagation();
      if (selectedPoolBallId !== null) {
        const idx = poolBalls.findIndex((b) => b.id === selectedPoolBallId);
        if (idx !== -1) {
          const val = poolBalls[idx].val;
          poolBalls.splice(idx, 1);
          selectedPoolBallId = null;
          g._onDropValue(val);
          renderBallPool();
        }
      } else {
        showToast("Kéo bóng từ khay dưới vào khe này (hoặc chạm chọn bóng trước rồi bấm vào đây)");
      }
    });

    dropzonesLayer.appendChild(g);
  }

  /* ==================== DUYỆT CÂY & MÔ PHỎNG ==================== */
  function getTraversals(root) {
    const nlr = [];
    const lnr = [];
    const lrn = [];

    function traverse(node) {
      if (!node) return;
      nlr.push({ id: node.id, val: node.val });
      traverse(node.left);
      lnr.push({ id: node.id, val: node.val });
      traverse(node.right);
      lrn.push({ id: node.id, val: node.val });
    }
    traverse(root);
    return { nlr, lnr, lrn };
  }

  function updateTraversalDisplay() {
    const { nlr, lnr, lrn } = getTraversals(rootNode);
    outNlr.textContent = nlr.length ? nlr.map((x) => x.val).join(separator) : "—";
    outLnr.textContent = lnr.length ? lnr.map((x) => x.val).join(separator) : "—";
    outLrn.textContent = lrn.length ? lrn.map((x) => x.val).join(separator) : "—";
  }

  function stopAllSimulations() {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    stopAutoPlay();
    nodesLayer.querySelectorAll(".tree-node-group").forEach((el) => {
      el.classList.remove("is-visiting", "is-visited");
    });
  }

  function startTraversalSimulation(orderType) {
    stopAllSimulations();
    closeStepPlayer();
    const { nlr, lnr, lrn } = getTraversals(rootNode);
    const seq = orderType === "nlr" ? nlr : orderType === "lnr" ? lnr : lrn;
    if (seq.length === 0) {
      showToast("Cây đang trống!");
      return;
    }

    let step = 0;
    showToast(`Đang mô phỏng duyệt ${orderType.toUpperCase()}...`);

    const tick = () => {
      nodesLayer.querySelectorAll(".tree-node-group.is-visiting").forEach((el) => {
        el.classList.remove("is-visiting");
        el.classList.add("is-visited");
      });

      if (step >= seq.length) {
        clearInterval(simTimer);
        simTimer = null;
        return;
      }

      const currentId = seq[step].id;
      const targetGroup = nodesLayer.querySelector(`[data-node-id="${currentId}"]`);
      if (targetGroup) {
        targetGroup.classList.add("is-visiting");
      }
      step++;
    };

    tick();
    simTimer = setInterval(tick, 520);
  }

  /* ==================== PAN & ZOOM BẰNG POINTER EVENTS (CHUỘT + CẢM ỨNG) ==================== */
  function applyTransform() {
    viewportGroup.setAttribute("transform", `translate(${panX}, ${panY}) scale(${scale})`);
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  }

  function centerTree() {
    const rect = canvasStage.getBoundingClientRect();
    if (!rootNode) {
      scale = 1;
      panX = rect.width / 2;
      panY = rect.height / 2;
      applyTransform();
      return;
    }

    computeLayout(rootNode);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    function scan(node) {
      if (!node) return;
      minX = Math.min(minX, node.x - NODE_RADIUS);
      maxX = Math.max(maxX, node.x + NODE_RADIUS + 14);
      minY = Math.min(minY, node.y - NODE_RADIUS - 10);
      maxY = Math.max(maxY, node.y + NODE_RADIUS + 40);
      scan(node.left);
      scan(node.right);
    }
    scan(rootNode);

    const treeW = Math.max(maxX - minX, 120);
    const treeH = Math.max(maxY - minY, 120);
    const pad = 76;
    const fitScale = Math.min((rect.width - pad) / treeW, (rect.height - pad) / treeH, 1.25);
    scale = Math.max(0.35, fitScale);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    panX = rect.width / 2 - centerX * scale;
    panY = rect.height / 2 - centerY * scale + 12;
    applyTransform();
  }

  canvasStage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".tree-node-group") || e.target.closest(".drop-slot-group") || e.target.closest(".node-popover") || e.target.closest(".step-card")) {
      return;
    }
    hideNodePopover();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      isPanning = true;
      panStartX = e.clientX - panX;
      panStartY = e.clientY - panY;
    } else if (activePointers.size === 2) {
      isPanning = false;
      const pts = Array.from(activePointers.values());
      initialPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      initialPinchScale = scale;
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && isPanning) {
      panX = e.clientX - panStartX;
      panY = e.clientY - panStartY;
      applyTransform();
    } else if (activePointers.size === 2 && initialPinchDist) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextScale = Math.min(2.5, Math.max(0.25, initialPinchScale * (dist / initialPinchDist)));
      const rect = canvasStage.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      panX = midX - ((midX - panX) / scale) * nextScale;
      panY = midY - ((midY - panY) / scale) * nextScale;
      scale = nextScale;
      applyTransform();
    }
  });

  const releasePointer = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) initialPinchDist = null;
    if (activePointers.size === 0) isPanning = false;
  };
  window.addEventListener("pointerup", releasePointer);
  window.addEventListener("pointercancel", releasePointer);

  canvasStage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      hideNodePopover();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const nextScale = Math.min(2.5, Math.max(0.25, scale * factor));
      const rect = canvasStage.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      panX = mx - ((mx - panX) / scale) * nextScale;
      panY = my - ((my - panY) / scale) * nextScale;
      scale = nextScale;
      applyTransform();
    },
    { passive: false }
  );

  btnZoomIn.addEventListener("click", () => {
    scale = Math.min(2.5, scale * 1.15);
    applyTransform();
  });

  btnZoomOut.addEventListener("click", () => {
    scale = Math.max(0.25, scale / 1.15);
    applyTransform();
  });

  btnCenter.addEventListener("click", centerTree);

  /* ==================== KHAY BÓNG LUYỆN TẬP & POINTER DRAG-AND-DROP ==================== */
  let ballUid = 1;
  function spawnBallsFromArray(silent = false) {
    const raw = parseNumbersFromString(arrayInput.value, false);
    const { unique, duplicates } = filterUniqueNumbers(raw);
    if (unique.length === 0) {
      if (!silent) showToast("Không có số hợp lệ để tạo bóng!");
      return;
    }
    poolBalls = unique.map((val) => ({ id: "b" + ballUid++, val }));
    answerBalls = [];
    selectedPoolBallId = null;
    renderBallPool();
    renderAnswerZone();
    if (!silent) {
      if (duplicates.length > 0) {
        showToast(`Đã tạo ${poolBalls.length} bóng (lọc bỏ ${duplicates.length} số trùng)`);
      } else {
        showToast(`Đã tạo ${poolBalls.length} bóng luyện tập`);
      }
    }
  }

  function setupPointerBallDrag(el, ball, source, index) {
    let startX = 0;
    let startY = 0;
    let isDragging = false;
    let ghostEl = null;
    let lastTapTime = 0;

    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      startX = e.clientX;
      startY = e.clientY;
      isDragging = false;
      el.setPointerCapture(e.pointerId);

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!isDragging && Math.hypot(dx, dy) > 6) {
          isDragging = true;
          ghostEl = document.createElement("div");
          ghostEl.className = "floating-drag-ball";
          ghostEl.textContent = ball.val;
          document.body.appendChild(ghostEl);
        }
        if (isDragging && ghostEl) {
          ghostEl.style.left = `${ev.clientX}px`;
          ghostEl.style.top = `${ev.clientY}px`;

          // Highlight vùng thả bên dưới
          document.querySelectorAll(".drag-over").forEach((n) => n.classList.remove("drag-over"));
          const under = document.elementsFromPoint(ev.clientX, ev.clientY);
          const slot = under.find((node) => node.closest && node.closest(".drop-slot-group"));
          if (slot) slot.closest(".drop-slot-group").classList.add("drag-over");
          const ansZone = under.find((node) => node.closest && node.closest("#answer-dropzone"));
          if (ansZone) answerDropzone.classList.add("drag-over");
        }
      };

      const onUp = (ev) => {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        document.querySelectorAll(".drag-over").forEach((n) => n.classList.remove("drag-over"));

        if (ghostEl) {
          ghostEl.remove();
          ghostEl = null;
        }

        if (isDragging) {
          const under = document.elementsFromPoint(ev.clientX, ev.clientY);
          const slotHit = under.find((node) => node.closest && node.closest(".drop-slot-group"));
          const ansHit = under.find((node) => node.closest && node.closest("#answer-dropzone"));
          const poolHit = under.find((node) => node.closest && node.closest("#ball-pool"));

          if (slotHit) {
            const group = slotHit.closest(".drop-slot-group");
            if (group && typeof group._onDropValue === "function") {
              if (source === "pool") poolBalls.splice(index, 1);
              else answerBalls.splice(index, 1);
              group._onDropValue(ball.val);
              renderBallPool();
              renderAnswerZone();
            }
          } else if (ansHit) {
            const item = { id: ball.id, val: ball.val, status: null };
            if (source === "pool") {
              poolBalls.splice(index, 1);
              answerBalls.push(item);
            } else {
              answerBalls.splice(index, 1);
              answerBalls.push(item);
            }
            renderBallPool();
            renderAnswerZone();
          } else if (poolHit && source === "answer") {
            const [moved] = answerBalls.splice(index, 1);
            poolBalls.push({ id: moved.id, val: moved.val });
            renderBallPool();
            renderAnswerZone();
          }
        } else {
          // Xử lý chạm đơn & chạm đúp (hỗ trợ cả mobile lẫn desktop)
          const now = Date.now();
          if (now - lastTapTime < 280) {
            // Chạm đúp
            lastTapTime = 0;
            if (source === "pool") {
              poolBalls.splice(index, 1);
              answerBalls.push({ id: ball.id, val: ball.val, status: null });
              selectedPoolBallId = null;
            } else {
              answerBalls.splice(index, 1);
              poolBalls.push({ id: ball.id, val: ball.val });
            }
            renderBallPool();
            renderAnswerZone();
          } else {
            lastTapTime = now;
            if (source === "pool") {
              selectedPoolBallId = selectedPoolBallId === ball.id ? null : ball.id;
              renderBallPool();
            }
          }
        }
      };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
    });
  }

  function createBallElement(ball, source, index) {
    const el = document.createElement("div");
    el.className = "num-ball";
    if (source === "pool" && ball.id === selectedPoolBallId) {
      el.classList.add("is-selected");
    }
    if (ball.status === "correct") el.classList.add("is-correct");
    if (ball.status === "wrong") el.classList.add("is-wrong");

    el.textContent = ball.val;
    setupPointerBallDrag(el, ball, source, index);
    return el;
  }

  function renderBallPool() {
    ballPoolEl.innerHTML = "";
    poolBalls.forEach((ball, idx) => {
      ballPoolEl.appendChild(createBallElement(ball, "pool", idx));
    });
  }

  function renderAnswerZone() {
    answerDropzone.innerHTML = "";
    answerBalls.forEach((ball, idx) => {
      answerDropzone.appendChild(createBallElement(ball, "answer", idx));
    });
  }

  function setPracticeMode(open) {
    practiceOpen = open;
    if (practiceOpen) {
      ballDock.classList.remove("hidden");
      btnTogglePractice.classList.add("active");
      if (poolBalls.length === 0 && answerBalls.length === 0) {
        spawnBallsFromArray(true);
      }
    } else {
      ballDock.classList.add("hidden");
      btnTogglePractice.classList.remove("active");
    }
    renderTree(rootNode);
  }

  btnTogglePractice.addEventListener("click", () => setPracticeMode(!practiceOpen));
  btnClosePractice.addEventListener("click", () => setPracticeMode(false));

  btnAddSingleBall.addEventListener("click", () => {
    const val = Number(singleBallInput.value);
    if (singleBallInput.value.trim() === "" || !Number.isFinite(val)) {
      showToast("Nhập số hợp lệ để thêm bóng!");
      return;
    }
    if (poolBalls.some((b) => b.val === val) || answerBalls.some((b) => b.val === val)) {
      showToast(`Bóng số ${val} đã có trong khay!`);
      return;
    }
    poolBalls.push({ id: "b" + ballUid++, val });
    singleBallInput.value = "";
    renderBallPool();
  });

  singleBallInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") btnAddSingleBall.click();
  });

  btnResetBalls.addEventListener("click", () => spawnBallsFromArray(false));

  btnCheckAnswer.addEventListener("click", () => {
    if (!rootNode) {
      showToast("Chưa có cây để kiểm tra đáp án!");
      return;
    }
    const type = checkOrderType.value;
    const { nlr, lnr, lrn } = getTraversals(rootNode);
    const expected = (type === "nlr" ? nlr : type === "lnr" ? lnr : lrn).map((x) => x.val);

    if (answerBalls.length === 0) {
      showToast("Hãy kéo các bóng vào hàng xếp duyệt trước!");
      return;
    }

    let allRight = answerBalls.length === expected.length;
    answerBalls.forEach((b, i) => {
      if (i < expected.length && b.val === expected[i]) {
        b.status = "correct";
      } else {
        b.status = "wrong";
        allRight = false;
      }
    });
    renderAnswerZone();

    if (allRight) {
      showToast(`Chính xác 100% thứ tự ${type.toUpperCase()}!`);
    } else {
      showToast(`Chưa khớp (${answerBalls.length}/${expected.length} nút). Kiểm tra lại bóng đỏ!`);
    }
  });

  btnClearAnswer.addEventListener("click", () => {
    answerBalls.forEach((b) => poolBalls.push({ id: b.id, val: b.val }));
    answerBalls = [];
    renderBallPool();
    renderAnswerZone();
  });

  /* ==================== XUẤT HÌNH ẢNH PNG / CLIPBOARD ==================== */
  function renderTreeToCanvas(callback) {
    if (!rootNode) {
      showToast("Cây đang trống, không có gì để xuất ảnh!");
      return;
    }

    computeLayout(rootNode);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    function scan(node) {
      if (!node) return;
      minX = Math.min(minX, node.x - NODE_RADIUS);
      maxX = Math.max(maxX, node.x + NODE_RADIUS + (showBalanceFactor ? 16 : 0));
      minY = Math.min(minY, node.y - NODE_RADIUS - (showBalanceFactor ? 10 : 0));
      maxY = Math.max(maxY, node.y + NODE_RADIUS);
      scan(node.left);
      scan(node.right);
    }
    scan(rootNode);

    const pad = 28;
    const width = Math.ceil(maxX - minX + pad * 2);
    const height = Math.ceil(maxY - minY + pad * 2);
    const dpr = 2;

    const canvas = document.createElement("canvas");
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    ctx.fillStyle = exportBg;
    ctx.fillRect(0, 0, width, height);

    const offsetX = -minX + pad;
    const offsetY = -minY + pad;

    ctx.strokeStyle = "#2d2d2d";
    ctx.lineWidth = 2.3;
    ctx.lineCap = "round";

    function drawCanvasEdges(node) {
      if (!node) return;
      if (node.left) {
        ctx.beginPath();
        ctx.moveTo(node.x + offsetX, node.y + offsetY);
        ctx.lineTo(node.left.x + offsetX, node.left.y + offsetY);
        ctx.stroke();
        drawCanvasEdges(node.left);
      }
      if (node.right) {
        ctx.beginPath();
        ctx.moveTo(node.x + offsetX, node.y + offsetY);
        ctx.lineTo(node.right.x + offsetX, node.right.y + offsetY);
        ctx.stroke();
        drawCanvasEdges(node.right);
      }
    }
    drawCanvasEdges(rootNode);

    function drawCanvasNodes(node) {
      if (!node) return;
      const cx = node.x + offsetX;
      const cy = node.y + offsetY;

      ctx.beginPath();
      ctx.arc(cx, cy, NODE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#2d2d2d";
      ctx.stroke();

      ctx.font = "700 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#1e1e1e";
      ctx.fillText(String(node.val), cx, cy + 0.5);

      if (showBalanceFactor) {
        const bf = getBalanceFactor(node);
        const bfStr = bf > 0 ? `+${bf}` : `${bf}`;
        const bw = bfStr.length >= 2 ? 22 : 17;
        const bx = cx + 11;
        const by = cy - 25;
        ctx.fillStyle = Math.abs(bf) > 1 ? "#fee2e2" : "#eff6ff";
        ctx.fillRect(bx, by, bw, 14);
        ctx.strokeStyle = Math.abs(bf) > 1 ? "#f87171" : "#93c5fd";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, 14);
        ctx.font = "700 9.5px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
        ctx.fillStyle = Math.abs(bf) > 1 ? "#b91c1c" : "#1d4ed8";
        ctx.fillText(bfStr, bx + bw / 2, by + 7.5);
      }

      drawCanvasNodes(node.left);
      drawCanvasNodes(node.right);
    }
    drawCanvasNodes(rootNode);

    callback(canvas);
  }

  /* ==================== SỰ KIỆN POPOVER, SIDEBAR & THANH CÔNG CỤ ==================== */
  function closeAllTopPopovers() {
    document.querySelectorAll(".popover-panel").forEach((p) => p.classList.add("hidden"));
    document.getElementById("btn-export-menu").setAttribute("aria-expanded", "false");
  }

  function bindTopPopover(btnId, popoverId) {
    const btn = document.getElementById(btnId);
    const pop = document.getElementById(popoverId);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = pop.classList.contains("hidden");
      closeAllTopPopovers();
      if (willOpen) {
        pop.classList.remove("hidden");
        if (btnId === "btn-export-menu") btn.setAttribute("aria-expanded", "true");
      }
    });
    pop.addEventListener("click", (e) => e.stopPropagation());
  }

  bindTopPopover("btn-export-menu", "popover-export");
  bindTopPopover("btn-help-menu", "popover-help");
  bindTopPopover("btn-settings-menu", "popover-settings");

  window.addEventListener("click", () => {
    closeAllTopPopovers();
    hideNodePopover();
  });

  // Mobile Drawer & Desktop Sidebar Toggle
  function closeMobileSidebar() {
    sidebarWrapper.classList.remove("mobile-open");
    mobileBackdrop.classList.add("hidden");
  }

  btnToggleSidebar.addEventListener("click", () => {
    sidebarWrapper.classList.toggle("collapsed");
    setTimeout(centerTree, 260);
  });

  btnOpenMobileSidebar.addEventListener("click", () => {
    sidebarWrapper.classList.add("mobile-open");
    mobileBackdrop.classList.remove("hidden");
  });

  btnCloseMobileSidebar.addEventListener("click", closeMobileSidebar);
  mobileBackdrop.addEventListener("click", closeMobileSidebar);

  // Loại cây: BST / AVL
  document.querySelectorAll(".tree-type-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tree-type-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      treeType = btn.getAttribute("data-type");
      if (treeType === "avl") {
        chkShowBf.checked = true;
        showBalanceFactor = true;
        if (rootNode) {
          executeBalanceCurrentTree();
        }
      } else {
        renderTree(rootNode);
      }
    });
  });

  // Accordion Kết quả duyệt
  document.querySelectorAll(".accordion-header").forEach((header) => {
    header.addEventListener("click", () => {
      const targetId = header.getAttribute("data-target");
      const item = document.getElementById(targetId);
      const isOpen = item.classList.toggle("is-open");
      header.setAttribute("aria-expanded", String(isOpen));
    });
  });

  // Dấu phân cách duyệt
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      separator = btn.getAttribute("data-sep");
      updateTraversalDisplay();
    });
  });

  // Màu nền xuất ảnh
  document.querySelectorAll(".bg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".bg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      exportBg = btn.getAttribute("data-bg");
    });
  });

  document.getElementById("btn-download-png").addEventListener("click", () => {
    closeAllTopPopovers();
    renderTreeToCanvas((canvas) => {
      const link = document.createElement("a");
      link.download = "cay_nhi_phan.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      showToast("Đã tải xuống ảnh cay_nhi_phan.png");
    });
  });

  document.getElementById("btn-copy-img").addEventListener("click", () => {
    closeAllTopPopovers();
    renderTreeToCanvas((canvas) => {
      canvas.toBlob(async (blob) => {
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          showToast("Đã copy ảnh vào Clipboard (Ctrl+V để dán)!");
        } catch {
          showToast("Trình duyệt chặn copy trực tiếp, hãy dùng nút Tải PNG!");
        }
      }, "image/png");
    });
  });

  // Cài đặt trong ⚙
  chkShowBf.addEventListener("change", () => {
    showBalanceFactor = chkShowBf.checked;
    if (stepSequence.length > 0) renderCurrentStep();
    else renderTree(rootNode);
  });

  chkShowSlots.addEventListener("change", () => {
    showDropSlots = chkShowSlots.checked;
    renderTree(rootNode);
  });

  // Thêm nút từ thanh công cụ
  function handleInsertFromToolbar() {
    const raw = parseNumbersFromString(insertNodeInput.value, false);
    if (raw.length === 0) {
      showToast("Nhập ít nhất 1 số để thêm!");
      return;
    }
    if (raw.some((v) => Number.isNaN(v))) {
      showToast("Giá trị nhập vào không hợp lệ!");
      return;
    }
    insertNodeInput.value = "";
    insertValuesWithSteps(raw);
  }

  btnInsertNode.addEventListener("click", handleInsertFromToolbar);
  insertNodeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleInsertFromToolbar();
    }
  });

  // Xác nhận / Hủy xóa trong popover nút
  btnConfirmDelete.addEventListener("click", (e) => {
    e.stopPropagation();
    if (selectedNodeForAction) {
      deleteNodeWithSteps(selectedNodeForAction.node.id);
    }
  });

  btnCancelDelete.addEventListener("click", (e) => {
    e.stopPropagation();
    hideNodePopover();
  });

  nodeActionPopover.addEventListener("click", (e) => e.stopPropagation());

  // Thanh công cụ chính
  btnBalance.addEventListener("click", executeBalanceCurrentTree);
  btnUndo.addEventListener("click", handleUndo);
  btnClearTree.addEventListener("click", () => {
    if (!rootNode) return;
    stopAllSimulations();
    closeStepPlayer();
    hideNodePopover();
    pushUndo();
    rootNode = null;
    syncArrayInputFromTree(true);
    renderTree(rootNode);
    updateTraversalDisplay();
    centerTree();
    showToast("Đã xóa toàn bộ cây");
  });

  // Sidebar actions
  btnBuildTree.addEventListener("click", () => buildTreeFromSidebar(true));
  btnSyncArray.addEventListener("click", () => syncArrayInputFromTree(false));
  arrayInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      buildTreeFromSidebar(true);
    }
  });

  // Copy & Mô phỏng duyệt
  document.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const order = btn.getAttribute("data-order");
      const text =
        order === "nlr" ? outNlr.textContent : order === "lnr" ? outLnr.textContent : outLrn.textContent;
      if (!text || text === "—") return;
      try {
        await navigator.clipboard.writeText(text);
        showToast(`Đã copy chuỗi ${order.toUpperCase()}`);
      } catch {
        showToast("Không thể copy tự động!");
      }
    });
  });

  document.querySelectorAll(".btn-sim").forEach((btn) => {
    btn.addEventListener("click", () => {
      startTraversalSimulation(btn.getAttribute("data-order"));
    });
  });

  // Phím tắt Ctrl+Z & Mũi tên trái/phải cho trình phát bước
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      if (document.activeElement !== arrayInput && document.activeElement !== insertNodeInput && !btnUndo.disabled) {
        e.preventDefault();
        handleUndo();
      }
    } else if (stepSequence.length > 0 && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
      if (e.key === "ArrowLeft") btnStepPrev.click();
      else if (e.key === "ArrowRight") btnStepNext.click();
    }
  });

  // Khởi tạo mặc định
  buildTreeFromSidebar(true);
  undoStack = [];
  btnUndo.disabled = true;
})();
