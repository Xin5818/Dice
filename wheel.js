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
  paintWheel(items, rotation);
  wheel.setAttribute("aria-label", `转盘：${items.map((item) => item.name).join("、") || "本轮已结束"}`);
  updateControls();
}

function paintWheel(items, degrees) {
  ctx.clearRect(0, 0, 800, 800);
  const arc = Math.PI * 2 / items.length;
  items.forEach((item, index) => {
    const start = degrees * Math.PI / 180 - Math.PI / 2 + index * arc;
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
    const center = start + arc / 2;
    ctx.rotate(center);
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
    // Keep the outer end clear of the pointer, even on narrow screens.
    ctx.translate(320, 0);
    const onLeft = Math.cos(center) < -1e-10;
    if (onLeft) ctx.rotate(Math.PI);
    ctx.textAlign = onLeft ? "left" : "right";
    ctx.textBaseline = "middle";
    ctx.fillText(item.name, 0, 0, maxWidth);
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(400, 400, 30, 0, Math.PI * 2);
  ctx.fillStyle = "#e8edf4";
  ctx.fill();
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
  const travel = 360 * 6 + (target - current + 360) % 360;
  const duration = 3000 + Math.floor(Math.random() * 2001);
  const started = performance.now();
  function animate(now) {
    const progress = Math.max(0, (now - started) / duration);
    if (progress < 1) {
      paintWheel(items, current + travel * (1 - (1 - progress) ** 4));
      requestAnimationFrame(animate);
      return;
    }
    rotation = target;
    paintWheel(items, rotation);
    spinning = false;
    document.getElementById("resultText").textContent = winner.name;
    // Keep the winning wheel visible until the result is dismissed.
    if (removeWinner.checked) removed.push(winner.index);
    saveConfig();
    updateControls();
    resultDialog.showModal();
  }
  requestAnimationFrame(animate);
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

const themeDialog = document.getElementById("themeDialog");
const themeName = document.getElementById("themeName");
const themeError = document.getElementById("themeError");
const deleteTheme = document.getElementById("deleteTheme");
const updateTheme = document.getElementById("updateTheme");
let themes = [];
let selectedTheme = null;
let themeStorageReady = false;

function loadThemes() {
  try {
    const saved = JSON.parse(localStorage.getItem("wheelThemes") ?? "[]");
    if (!Array.isArray(saved) || !saved.every((theme) =>
      theme && typeof theme.name === "string" && validOptions(theme.options)
    )) throw new Error();
    themes = saved;
    themeStorageReady = true;
  } catch {
    themeStorageReady = false;
    editorError.textContent = "无法读取本地主题，暂时无法管理主题。";
  }
  renderThemes();
}

function storeThemes(next) {
  try {
    localStorage.setItem("wheelThemes", JSON.stringify(next));
  } catch {
    themeError.textContent = "主题保存失败，请检查浏览器存储空间。";
    return;
  }
  themes = next;
  renderThemes();
  themeDialog.close();
}

function showThemeDialog(theme = null) {
  if (!themeStorageReady) {
    editorError.textContent = "无法读取本地主题，请重新打开编辑器。";
    return;
  }
  if (!theme && themes.length >= 20) {
    alert("最多保存 20 个自定义主题。");
    return;
  }
  if (!theme && !validatedDraft()) return;
  selectedTheme = theme;
  document.getElementById("themeTitle").textContent = theme ? "管理主题" : "保存为主题";
  document.getElementById("confirmTheme").textContent = theme ? "重命名" : "保存";
  deleteTheme.hidden = updateTheme.hidden = !theme;
  themeName.value = theme?.name ?? "";
  themeError.textContent = "";
  themeDialog.showModal();
  themeName.select();
}

function applyTheme(items) {
  if (JSON.stringify(draft) !== JSON.stringify(options) && !confirm("是否覆盖当前选项？")) return;
  draft = items.map((item) => ({ ...item }));
  editorError.textContent = "";
  renderEditor();
  applyOptions(draft.map((item) => ({ ...item })));
}

function renderThemes() {
  const bar = document.getElementById("templates");
  bar.replaceChildren();
  function button(label, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "btn btn-secondary";
    element.textContent = label;
    element.addEventListener("click", action);
    return element;
  }
  Object.entries(TEMPLATES).forEach(([title, names]) => {
    bar.append(button(title, () => applyTheme(makeOptions(names))));
  });
  themes.forEach((theme) => {
    const chip = document.createElement("span");
    chip.className = "theme-chip";
    const manage = button("⋯", () => showThemeDialog(theme));
    manage.title = "管理主题";
    manage.setAttribute("aria-label", "管理主题 " + theme.name);
    chip.append(button("★ " + theme.name, () => applyTheme(theme.options)), manage);
    bar.append(chip);
  });
}

document.getElementById("saveTheme").addEventListener("click", () => showThemeDialog());
document.getElementById("cancelTheme").addEventListener("click", () => themeDialog.close());
document.getElementById("themeForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = themeName.value.trim();
  if (!name || Array.from(name).length > 8) {
    themeError.textContent = "主题名称必填，且不能超过 8 个字。";
    return;
  }
  if (Object.hasOwn(TEMPLATES, name) || themes.some((theme) => theme !== selectedTheme && theme.name === name)) {
    themeError.textContent = "该主题名称已存在。";
    return;
  }
  if (selectedTheme) {
    storeThemes(themes.map((theme) => theme === selectedTheme ? { ...theme, name } : theme));
  } else {
    const items = validatedDraft();
    if (items) storeThemes([...themes, { id: Date.now().toString(), name, options: items }]);
  }
});
deleteTheme.addEventListener("click", () => {
  if (confirm("确定删除主题「" + selectedTheme.name + "」吗？")) {
    storeThemes(themes.filter((theme) => theme !== selectedTheme));
  }
});
updateTheme.addEventListener("click", () => {
  const items = validatedDraft();
  if (!items) {
    themeDialog.close();
    return;
  }
  if (confirm("用当前选项覆盖主题「" + selectedTheme.name + "」吗？")) {
    storeThemes(themes.map((theme) => theme === selectedTheme ? { ...theme, options: items } : theme));
  }
});

spinBtn.addEventListener("click", spin);
editBtn.addEventListener("click", () => {
  draft = options.map((item) => ({ ...item }));
  editorError.textContent = "";
  loadThemes();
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
function validatedDraft() {
  editorError.textContent = "";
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
  return cleaned;
}

function applyOptions(cleaned) {
  options = cleaned;
  removed = [];
  saveConfig();
  refreshRound();
}

document.getElementById("editorForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const cleaned = validatedDraft();
  if (!cleaned) return;
  applyOptions(cleaned);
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
