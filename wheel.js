const PALETTE = ["#fda4af", "#93c5fd", "#fcd34d", "#6ee7b7", "#c4b5fd", "#fdba74", "#67e8f9", "#f9a8d4", "#bef264", "#a5b4fc", "#fca5a5", "#5eead4"];
const TEMPLATES = {
  "今天吃什么": ["火锅", "面条", "米饭", "烧烤", "饺子", "轻食"],
  "真心话大冒险": ["真心话", "大冒险"],
  "是/否": ["是", "否"],
};
const WHEEL_STORAGE_KEY = "custom-wheel";
const wheel = document.getElementById("wheel");
const ctx = wheel.getContext("2d");
const spinBtn = document.getElementById("spinBtn");
const editBtn = document.getElementById("editBtn");
const roundBtn = document.getElementById("roundBtn");
const removeWinner = document.getElementById("removeWinner");
const editor = document.getElementById("editor");
const resultDialog = document.getElementById("resultDialog");
const optionList = document.getElementById("optionList");
const editorError = document.getElementById("editorError");
let options = makeOptions(TEMPLATES["今天吃什么"]);
let removed = [];
let draft = [];
let spinning = false;
let rotation = 0;

function makeOptions(names) {
  return names.map((name, index) => ({ name, color: PALETTE[index] }));
}

function validOptions(items) {
  return Array.isArray(items) && items.length >= 2 && items.length <= 12 &&
    items.every((item) => item && typeof item.name === "string" &&
      item.name.trim().length > 0 && Array.from(item.name).length <= 10 &&
      /^#[0-9a-f]{6}$/i.test(item.color));
}

function saveConfig() {
  try {
    localStorage.setItem(WHEEL_STORAGE_KEY, JSON.stringify({ options, removed, removeWinner: removeWinner.checked }));
    document.getElementById("storageStatus").textContent = "";
  } catch {
    document.getElementById("storageStatus").textContent = "浏览器无法保存配置，本次修改仅在当前页面有效。";
  }
}

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(WHEEL_STORAGE_KEY));
    if (!saved || !validOptions(saved.options)) return;
    options = saved.options.map((item) => ({ name: item.name.trim(), color: item.color }));
    removeWinner.checked = saved.removeWinner === true;
    if (Array.isArray(saved.removed)) {
      removed = [...new Set(saved.removed.filter((index) => Number.isInteger(index) && index >= 0 && index < options.length))];
    }
  } catch {
    // Keep defaults when storage is unavailable or corrupted.
  }
}

function activeOptions() {
  return options.map((item, index) => ({ ...item, index }))
    .filter((item) => !removeWinner.checked || !removed.includes(item.index));
}

function drawWheel() {
  const items = activeOptions();
  ctx.clearRect(0, 0, 800, 800);
  const arc = Math.PI * 2 / items.length;
  items.forEach((item, index) => {
    const start = -Math.PI / 2 + index * arc;
    ctx.beginPath();
    ctx.moveTo(400, 400);
    ctx.arc(400, 400, 390, start, start + arc);
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.strokeStyle = "#0f1419";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.translate(400, 400);
    ctx.rotate(start + arc / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 375, -arc / 2, arc / 2);
    ctx.closePath();
    ctx.clip();
    let size = 32;
    const maxWidth = 210;
    do {
      ctx.font = `600 ${size}px "Microsoft YaHei", sans-serif`;
      if (ctx.measureText(item.name).width <= maxWidth) break;
      size -= 1;
    } while (size > 16);
    ctx.fillStyle = "#172033";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.name, 250, 0, maxWidth);
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(400, 400, 30, 0, Math.PI * 2);
  ctx.fillStyle = "#e8edf4";
  ctx.fill();
  wheel.setAttribute("aria-label", `转盘：${items.map((item) => item.name).join("、") || "本轮已结束"}`);
  updateControls();
}

function updateControls() {
  const enough = activeOptions().length >= 2;
  spinBtn.disabled = spinning || !enough;
  editBtn.disabled = spinning;
  roundBtn.disabled = spinning;
  removeWinner.disabled = spinning;
  document.getElementById("againBtn").disabled = !enough;
  document.getElementById("wheelStatus").textContent = enough ? "" : "剩余选项少于 2 个，请重置本轮或编辑选项。";
}

function resetRotation() {
  rotation = 0;
  wheel.style.transition = "none";
  wheel.style.transform = "rotate(0deg)";
}

function spin() {
  const items = activeOptions();
  if (spinning || items.length < 2) return;
  spinning = true;
  updateControls();
  const winnerIndex = Math.floor(Math.random() * items.length);
  const winner = items[winnerIndex];
  const sector = 360 / items.length;
  // Canvas starts at the top; align the chosen sector's center with the pointer.
  const target = (360 - (winnerIndex + 0.5) * sector) % 360;
  const current = ((rotation % 360) + 360) % 360;
  rotation += 360 * 6 + (target - current + 360) % 360;
  const duration = 3000 + Math.floor(Math.random() * 2001);
  let finished = false;
  let fallback;
  function finish(event) {
    if (event && (event.target !== wheel || event.propertyName !== "transform")) return;
    if (finished) return;
    finished = true;
    clearTimeout(fallback);
    wheel.removeEventListener("transitionend", finish);
    spinning = false;
    document.getElementById("resultText").textContent = winner.name;
    // Keep the winning wheel visible until the result is dismissed.
    if (removeWinner.checked) removed.push(winner.index);
    saveConfig();
    updateControls();
    resultDialog.showModal();
  }
  wheel.addEventListener("transitionend", finish);
  wheel.getBoundingClientRect();
  wheel.style.transition = `transform ${duration}ms cubic-bezier(0.12, 0.75, 0.15, 1)`;
  wheel.style.transform = `rotate(${rotation}deg)`;
  fallback = setTimeout(() => finish(), duration + 150);
}

function refreshRound() {
  resetRotation();
  drawWheel();
}

function renderEditor() {
  optionList.replaceChildren();
  draft.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "option-row";
    const name = document.createElement("input");
    name.type = "text";
    name.value = item.name;
    name.placeholder = "选项名称";
    name.setAttribute("aria-label", `选项 ${index + 1} 名称，最多 10 个字`);
    name.addEventListener("input", () => { item.name = name.value; });
    const color = document.createElement("input");
    color.type = "color";
    color.value = item.color;
    color.setAttribute("aria-label", `选项 ${index + 1} 颜色`);
    color.addEventListener("input", () => { item.color = color.value; });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-secondary";
    remove.textContent = "−";
    remove.title = "删除选项";
    remove.setAttribute("aria-label", `删除选项 ${index + 1}`);
    remove.disabled = draft.length <= 2;
    remove.addEventListener("click", () => {
      draft.splice(index, 1);
      editorError.textContent = "";
      renderEditor();
    });
    row.append(color, name, remove);
    optionList.append(row);
  });
  document.getElementById("addOption").disabled = draft.length >= 12;
}

Object.entries(TEMPLATES).forEach(([title, names]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-secondary";
  button.textContent = title;
  button.addEventListener("click", () => {
    draft = makeOptions(names);
    editorError.textContent = "";
    renderEditor();
  });
  document.getElementById("templates").append(button);
});

spinBtn.addEventListener("click", spin);
editBtn.addEventListener("click", () => {
  draft = options.map((item) => ({ ...item }));
  editorError.textContent = "";
  renderEditor();
  editor.showModal();
});
document.getElementById("closeEditor").addEventListener("click", () => editor.close());
document.getElementById("addOption").addEventListener("click", () => {
  if (draft.length >= 12) return;
  draft.push({ name: "", color: PALETTE[draft.length] });
  renderEditor();
  optionList.lastElementChild.querySelector('input[type="text"]').focus();
});
document.getElementById("restoreDefault").addEventListener("click", () => {
  draft = makeOptions(TEMPLATES["今天吃什么"]);
  editorError.textContent = "";
  renderEditor();
});
document.getElementById("editorForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const cleaned = draft.map((item) => ({ ...item, name: item.name.trim() }));
  const invalid = cleaned.findIndex((item) => !item.name || Array.from(item.name).length > 10);
  if (invalid !== -1) {
    editorError.textContent = `第 ${invalid + 1} 项名称必填，且不能超过 10 个字。`;
    optionList.children[invalid].querySelector('input[type="text"]').focus();
    return;
  }
  if (!validOptions(cleaned)) {
    editorError.textContent = "请设置 2～12 个选项，并选择有效颜色。";
    return;
  }
  options = cleaned;
  removed = [];
  saveConfig();
  refreshRound();
  editor.close();
});
roundBtn.addEventListener("click", () => {
  removed = [];
  saveConfig();
  refreshRound();
});
removeWinner.addEventListener("change", () => {
  removed = [];
  saveConfig();
  refreshRound();
});
document.getElementById("closeResult").addEventListener("click", () => resultDialog.close());
resultDialog.addEventListener("close", () => {
  if (removeWinner.checked && !spinning) refreshRound();
});
document.getElementById("againBtn").addEventListener("click", () => {
  resultDialog.close();
  if (removeWinner.checked) refreshRound();
  spin();
});

loadConfig();
drawWheel();
