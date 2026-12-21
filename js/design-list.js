/* moved from js/design/panel-right.js */
/* =========================================================
 * 아이템 삭제
========================================================= */
function removeItem(id) {
  const idx = cartItems.findIndex((x) => x.id === id);
  if (idx >= 0) {
    cartItems.splice(idx, 1);
  }

  if (selectedItemId === id) {
    selectedItemId = null;
    clearEditor();
  }

  renderCart();
  updateActionLocks();
}

/* =========================================================
 * 선택 아이템 -> 좌측 폼 동기화
========================================================= */
function syncLeftFormFromItem(it) {
  if (!it) return;

  profileEl.value = it.profile;
  setCapTypeOptions();
  capTypeEl.value = it.capType;

  if (it.profile === "OEM") {
    laserEl.disabled = false;
    laserEl.value = it.laser || "none";
  } else {
    laserEl.disabled = true;
    laserEl.value = "none";
  }

  if (qtyEl) qtyEl.value = String(it.qty);
  updateBgLockUI(it.profile, it.laser);

  // 실제 캔버스 크기와 배경 UI는 loadItemToCanvas()에서 저장된 시안 상태 기준으로 복원합니다.
  refreshOpenTooltips();
}

/* =========================================================
 * 아이템 선택
========================================================= */
function cloneItemForEditorLoad(item) {
  // 시안 확인/수정 시에는 저장된 시안 자체를 건드리지 않고,
  // 저장 상태를 편집 캔버스에 복원만 해야 합니다.
  // 그래서 로드용 얕은 복사본을 만들어 이전 시안이 초기화/덮어쓰기 되지 않게 합니다.
  return {
    ...item,
    originalFiles: Array.isArray(item.originalFiles) ? item.originalFiles.slice() : [],
    design: item.design ? JSON.parse(JSON.stringify(item.design)) : null,
  };
}

async function selectItem(id) {
  if (uiLocked) return;

  // 다른 시안으로 넘어가기 전 현재 편집 상태를 저장합니다.
  // 단, 시안 불러오기 중에는 userImg가 잠깐 null이므로 저장하면 기존 이미지가 날아갑니다.
  if (selectedItemId && selectedItemId !== id && !(typeof isLoadingItemToCanvas !== "undefined" && isLoadingItemToCanvas)) {
    const prev = cartItems.find((x) => x.id === selectedItemId);
    if (prev && typeof saveCanvasToItem === "function") {
      saveCanvasToItem(prev);
    }
  }

  const it = cartItems.find((x) => x.id === id);
  if (!it) return;

  if (!it.design) {
    it.design = {
      imgDataUrl: null,
      cx: canvas.width / 2,
      cy: canvas.height / 2,
      scale: 1,
      rot: 0,
      bgSet: false,
    };
  }

  const loadSnapshot = cloneItemForEditorLoad(it);

  selectedItemId = id;
  syncLeftFormFromItem(it);

  const size = getCanvasSize(it.profile, it.capType);
  resizeCanvasKeepView(size.w, size.h);

  await loadItemToCanvas(loadSnapshot);

  if (selTextEl) {
    selTextEl.textContent = `${it.profile} / ${getCapTypeDisplayName(it.capType)}`;
  }
  if (bgTextEl) bgTextEl.textContent = getItemBgLabel?.(it) || getItemBgColor(it);

  updateBgLockUI(it.profile, it.laser);
  redraw?.();

  // 확인/확정 화면에서 시안 카드나 "시안 수정"을 누르면
  // 저장된 시안 상태를 편집 캔버스에 복원한 뒤 제작 화면으로 돌아갑니다.
  if (document.body?.dataset?.step === "confirm") {
    setDesignStep?.("editor");
  }

  renderCart();
  updateActionLocks();
}

/* =========================================================
 * 시안 복제
 * - 이미지 배치 · 위치 · 크기 · 배경 색 · 텍스트까지 그대로 복사해 원본 바로 뒤에 넣고,
 *   복사본을 바로 편집 화면에 불러옴 → [이미지 교체]로 같은 위치 · 크기에 이미지만 바꾸면 됨
========================================================= */
async function duplicateItem(id) {
  if (uiLocked) return;

  // 지금 편집 중인 시안이면 화면의 최신 상태를 먼저 저장한 뒤 복사
  if (selectedItemId === id && !(typeof isLoadingItemToCanvas !== "undefined" && isLoadingItemToCanvas)) {
    const cur = cartItems.find((x) => x.id === id);
    if (cur && typeof saveCanvasToItem === "function") saveCanvasToItem(cur);
  }

  const idx = cartItems.findIndex((x) => x.id === id);
  if (idx < 0) return;

  const src = cartItems[idx];
  const copy = {
    ...src,
    id: "it_" + Math.random().toString(36).slice(2, 10),
    originalFiles: Array.isArray(src.originalFiles) ? src.originalFiles.slice() : [],
    design: src.design ? JSON.parse(JSON.stringify(src.design)) : null,
    // 복제한 시안에서만 [교체] 버튼을 보여주기 위한 표시
    duplicatedFrom: src.id,
  };
  cartItems.splice(idx + 1, 0, copy);

  await selectItem(copy.id);
  showToast("시안을 복제했어요. 이미지의 [교체]로 같은 위치 · 크기에 이미지만 바꿀 수 있어요.", "ok", 3200);
}

/* =========================================================
 * 새 시안 추가
========================================================= */
function addCurrentItemToCart() {
  if (!validateUserInfo(true)) return false;

  const hasCanvasDesign = (typeof hasImageObject === "function" ? hasImageObject() : !!userImg) || draftBgSet || (typeof hasTextObject === "function" && hasTextObject());
  if (!hasCanvasDesign) {
    showToast("이미지 업로드, 배경 설정 또는 텍스트 추가 후 시안을 추가해주세요.", "warn");
    return false;
  }

  // 캔버스에 빈 곳(체크무늬)이 있으면 옆면이 하얗게 찍히므로 막음:
  // 배경색을 정했거나(흰색도 OK) 이미지로 캔버스를 꽉 채웠을 때만 추가 가능. 레이저(흰색 고정) 시안은 제외
  const laserFixed = typeof isLaserFixedBg === "function" && isLaserFixedBg();
  if (!draftBgSet && !laserFixed && !isCanvasFullyCoveredByImages()) {
    showToast(
      "캔버스 전체 영역을 빈틈없이 채워 주세요.\n배경 탭에서 색상을 선택하거나 스포이드로 지정할 수 있습니다.\n목업 기준으로만 채울 경우, 제품 측면에 배경이 적용되지 않을 수 있습니다.",
      "warn",
      5200,
    );
    return false;
  }

  const p = profileEl.value;
  const cap = capTypeEl.value;
  const laser = p === "OEM" ? laserEl.value : "none";
  const qty = Math.max(1, toInt(qtyEl?.value, 1));
  const id = "it_" + Math.random().toString(36).slice(2, 10);

  const item = {
    id,
    profile: p,
    capType: cap,
    laser,
    qty,
    bgColor: draftBgColor || "#ffffff",
    originalFiles: typeof collectOriginalFiles === "function" ? collectOriginalFiles() : [], // 레이저 원본파일
    design: {
      imgDataUrl: null,
      images: typeof serializeImageObjects === "function" ? serializeImageObjects() : [],
      cx: imgCX,
      cy: imgCY,
      scaleX: imgScaleX,
      scaleY: imgScaleY,
      rot: imgRot,
      bgSet: !!draftBgSet,
      bgType: draftBgType,
      bgColor2: draftBgColor2 || "#fdcc63",
      bgDirection: draftBgDirection || "to-right",
      bgPosition: typeof normalizeGradientPosition === "function" ? normalizeGradientPosition(draftGradientPosition) : 0.5,
      bgSoftness: typeof normalizeGradientSoftness === "function" ? normalizeGradientSoftness(draftGradientSoftness) : 1,
      text: getCurrentTextState?.() || { enabled: false, value: "" },
    },
  };

  saveCanvasToItem(item);

  // 시안 리스트에서 기존 시안을 선택한 상태라면 새로 추가하지 않고 해당 시안을 수정 저장합니다.
  // 기존 코드처럼 무조건 unshift 하면 "시안 수정" 후 같은 시안이 하나 더 생깁니다.
  const editIdx = selectedItemId ? cartItems.findIndex((x) => x.id === selectedItemId) : -1;
  if (editIdx >= 0) {
    item.id = selectedItemId;
    if (cartItems[editIdx].duplicatedFrom) item.duplicatedFrom = cartItems[editIdx].duplicatedFrom;
    cartItems[editIdx] = item;
    showToast("시안이 수정되었습니다.", "ok");
  } else {
    // 수정 이유: unshift로 맨 앞에 추가하면 나중에 추가한 시안이 먼저 추가한
    // 시안보다 배열 앞쪽에 오게 되어, 파일명 순번(_01, _02...)과 접수 메일의
    // "시안 N" 번호가 실제로 만든 순서와 반대로 매겨짐(가장 나중에 올린
    // 시안이 1번이 됨). 항상 맨 뒤에 추가해서 시안 번호가 실제 업로드/제작
    // 순서와 일치하도록 한다.
    cartItems.push(item);
    showToast("시안이 추가되었습니다.", "ok");
  }

  clearEditor();
  renderCart();
  updateDraftInfo();
  updateActionLocks();

  return true;
}

/* =========================================================
 * HTML 이스케이프
========================================================= */
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/* =========================================================
 * 수량 정리
========================================================= */
function normalizeQty(value) {
  const qty = parseInt(value, 10);
  if (Number.isNaN(qty) || qty < 1) return 1;
  return qty;
}

/* =========================================================
 * 장바구니 썸네일 HTML
========================================================= */
function makeCartThumb(item) {
  const bg = escapeHtml(getItemBgCss?.(item) || getItemBgColor(item));
  const previewUrl = item?.design?.previewDataUrl || "";
  const rawImgUrl = item?.design?.imgDataUrl || item?.design?.images?.[0]?.imgDataUrl || "";
  const mockupUrl = item?.design?.mockupThumbDataUrl || "";

  // 키캡 모양 썸네일: 규격 비율 그대로 표시 (스페이스바처럼 아주 긴 키는 카드 위쪽에 한 줄로)
  if (mockupUrl) {
    const aspect = Number(item.design.mockupThumbAspect) || 1;
    const isWide = aspect >= 2;
    // 목업 이미지의 키캡 밖은 옅은 회색(#f4f5f7)으로 가려져 있으므로, 썸네일 칸의 남는 부분도
    // CSS 기본 회색 그대로 둔다. (예전처럼 시안 배경색을 깔면 좌우에 배경색 띠가 생겼음)
    const style = isWide
      ? `aspect-ratio:${aspect.toFixed(3)};width:min(100%, ${Math.round(aspect * 60)}px);`
      : `aspect-ratio:${aspect.toFixed(3)};height:64px;width:auto;`;
    return `
      <div class="cartThumb cartThumbMockup${isWide ? " is-wide" : ""}" style="${style}">
        <img src="${mockupUrl}" alt="시안 키캡 목업" />
      </div>
    `;
  }

  if (previewUrl) {
    return `
      <div class="cartThumb cartThumbRendered">
        <img src="${previewUrl}" alt="시안 썸네일" />
      </div>
    `;
  }

  if (rawImgUrl) {
    return `
      <div class="cartThumb" style="background:${bg};">
        <img src="${rawImgUrl}" alt="시안 썸네일" />
      </div>
    `;
  }

  return `
    <div class="cartThumb" style="background:${bg};">
      <div class="thumbEmpty"></div>
    </div>
  `;
}

/* =========================================================
 * 장바구니 1개 카드 HTML
========================================================= */
function buildCartItemHtml(item) {
  const activeClass = selectedItemId === item.id ? " selected" : "";
  // 스페이스바처럼 아주 긴 키는 시안 확인 화면(2열)에서 한 줄 전체를 차지
  // 2.25U · 스페이스바처럼 넓은 키는 폭이 좁은 모바일에서만 한 줄 전체 (PC는 2열 그대로)
  const thumbAspect = Number(item?.design?.mockupThumbAspect) || 0;
  const fullRowClass = thumbAspect >= 2 ? " cartWideRow" : "";
  const title = `${safeTrim(item.profile) || "-"} / ${getCapTypeDisplayName(item.capType)}`;
  const laserText = labelLaser(item);
  // 레이저 없음이면 줄 자체를 빼기
  const laserLine = laserText && laserText !== "레이저 없음" ? `<span>${escapeHtml(laserText)}</span>` : "";
  const qtyNum = normalizeQty(item.qty ?? 1);
  const bg = getItemBgLabel?.(item) || getItemBgColor(item);
  const textCount = Array.isArray(item?.design?.texts)
    ? item.design.texts.filter((t) => !!safeTrim(t?.value || "")).length
    : item?.design?.text?.enabled
      ? 1
      : 0;
  const textMeta = textCount ? (textCount > 1 ? `텍스트 ${textCount}개` : "텍스트 있음") : "";
  const designText = hasDesign(item) ? ["디자인 있음", textMeta].filter(Boolean).join(", ") : "디자인 없음";
  // 배경 값이 없으면("-") 빈 줄 대신 줄 자체를 빼기
  const bgText = safeTrim(String(bg ?? ""));
  const bgLine = bgText && bgText !== "-" ? `<span class="cartBgMeta">${escapeHtml(bgText)}</span>` : "";

  return `
    <div class="cartItem cartDesignCard${activeClass}${fullRowClass}" data-id="${escapeHtml(item.id)}">
      <div class="cartTop">
        ${makeCartThumb(item)}

        <div class="cartBody">
          <div class="cartTitle"><b>${escapeHtml(title)}</b></div>
          <!-- 시안 확인 / 확정 화면 전용 [수정] · [삭제] (CSS로 그 화면에서만 보임) -->
          <div class="cartMiniActions">
            <button type="button" class="cartMiniBtn" data-action="edit" data-id="${escapeHtml(item.id)}">
              <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.5l2 2L6 12l-2.8.8L4 10z"/></svg>
              수정
            </button>
            <button type="button" class="cartMiniBtn is-delete" data-action="delete" data-id="${escapeHtml(item.id)}">
              <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5h11M6 4.5V3h4v1.5M4 4.5l.7 9h6.6l.7-9"/></svg>
              삭제
            </button>
          </div>
          <div class="cartMeta cartMetaStack">
            ${laserLine}
            ${bgLine}
            <span>${escapeHtml(designText)}</span>
          </div>
        </div>
      </div>

      <div class="cartCardActions">
        <button
          type="button"
          class="cartEditBtn"
          data-action="edit"
          data-id="${escapeHtml(item.id)}"
        >수정</button>

        <button
          type="button"
          class="cartEditBtn cartDuplicateBtn"
          data-action="duplicate"
          data-id="${escapeHtml(item.id)}"
        >복제</button>

        <div class="cartQtyRow">
          <button
            type="button"
            class="cartBtn qty minus"
            data-action="minus"
            data-id="${escapeHtml(item.id)}"
            aria-label="수량 감소"
          >-</button>

          <input
            type="number"
            class="cartQtyInput"
            data-id="${escapeHtml(item.id)}"
            value="${qtyNum}"
            min="1"
            step="1"
            inputmode="numeric"
            aria-label="수량 입력"
          />

          <button
            type="button"
            class="cartBtn qty plus"
            data-action="plus"
            data-id="${escapeHtml(item.id)}"
            aria-label="수량 증가"
          >+</button>

          <button
            type="button"
            class="cartBtn delete"
            data-action="delete"
            data-id="${escapeHtml(item.id)}"
            aria-label="삭제"
          >x</button>
        </div>
      </div>
    </div>
  `;
}

/* =========================================================
 * 빈 장바구니 UI
========================================================= */
function renderEmptyCart() {
  if (!cartListEl) return;

  cartListEl.innerHTML = `
    <div class="cartItem cartEmpty">
      <div class="cartTitle"><b>추가된 시안이 없습니다.</b></div>
      <div class="cartMeta">좌측에서 이미지 업로드 또는 배경 설정 후 시안을 추가해주세요.</div>
    </div>
  `;

  if (cartCountEl) cartCountEl.textContent = "0";

  updateActionLocks?.();
}

/* =========================================================
 * 장바구니 렌더링
========================================================= */
function renderCart() {
  if (typeof scheduleDraftSave === "function") scheduleDraftSave();
  if (!cartListEl) return;

  if (!Array.isArray(cartItems) || !cartItems.length) {
    renderEmptyCart();
    return;
  }

  cartListEl.innerHTML = cartItems.map(buildCartItemHtml).join("");

  if (cartCountEl) {
    cartCountEl.textContent = String(cartItems.length);
  }

  updateActionLocks?.();
}

/* =========================================================
 * 장바구니 아이템 찾기
========================================================= */
function findCartItemById(id) {
  if (!Array.isArray(cartItems)) return null;
  return cartItems.find((item) => String(item.id) === String(id)) || null;
}

/* =========================================================
 * 장바구니 이벤트 위임
========================================================= */
cartListEl?.addEventListener("click", async (e) => {
  const actionBtn = e.target.closest("[data-action]");
  const qtyInput = e.target.closest(".cartQtyInput");
  const card = e.target.closest(".cartItem[data-id]");
  const id = actionBtn?.dataset.id || qtyInput?.dataset.id || card?.dataset.id;

  if (!id) return;

  if (actionBtn) {
    e.preventDefault();
    e.stopPropagation();

    const action = actionBtn.dataset.action;
    const item = findCartItemById(id);

    if (!item && action !== "delete") return;

    if (action === "delete") {
      // 바로 지우되, 몇 초 동안 [되돌리기]로 같은 자리에 되살릴 수 있게
      const index = cartItems.findIndex((x) => x.id === id);
      const removed = index >= 0 ? cartItems[index] : null;
      removeItem(id);
      updateActionLocks?.();
      if (removed) {
        showToast("시안을 삭제했습니다.", "info", 5000, {
          actionLabel: "되돌리기",
          onAction: () => {
            if (cartItems.some((x) => x.id === removed.id)) return;
            cartItems.splice(Math.min(index, cartItems.length), 0, removed);
            renderCart();
            updateActionLocks?.();
            showToast("삭제한 시안을 되돌렸습니다.", "ok", 1600);
          },
        });
      }
      return;
    }

    if (action === "duplicate") {
      await duplicateItem(id);
      return;
    }

    if (action === "edit") {
      await selectItem(id);
      showToast("선택한 시안을 불러왔습니다.", "info", 1400);
      return;
    }

    if (action === "minus") {
      item.qty = Math.max(1, normalizeQty(item.qty ?? 1) - 1);

      if (selectedItemId === id && qtyEl) {
        qtyEl.value = String(item.qty);
      }

      renderCart();
      showToast(`수량을 ${item.qty}개로 변경했습니다.`, "info", 1600);
      return;
    }

    if (action === "plus") {
      item.qty = Math.max(1, normalizeQty(item.qty ?? 1) + 1);

      if (selectedItemId === id && qtyEl) {
        qtyEl.value = String(item.qty);
      }

      renderCart();
      showToast(`수량을 ${item.qty}개로 변경했습니다.`, "info", 1600);
      return;
    }
  }

  if (qtyInput) {
    e.stopPropagation();
    return;
  }

  await selectItem(id);
});

/* =========================================================
 * 장바구니 수량 직접 입력
========================================================= */
cartListEl?.addEventListener("input", (e) => {
  const input = e.target.closest(".cartQtyInput");
  if (!input) return;

  const id = input.dataset.id;
  const item = findCartItemById(id);
  if (!item) return;

  item.qty = normalizeQty(input.value);

  if (selectedItemId === id && qtyEl) {
    qtyEl.value = String(item.qty);
  }
});

/* =========================================================
 * 장바구니 수량 입력값 보정
========================================================= */
cartListEl?.addEventListener("change", (e) => {
  const input = e.target.closest(".cartQtyInput");
  if (!input) return;

  const id = input.dataset.id;
  const item = findCartItemById(id);
  if (!item) return;

  item.qty = normalizeQty(input.value);
  input.value = String(item.qty);

  if (selectedItemId === id && qtyEl) {
    qtyEl.value = String(item.qty);
  }

  renderCart();
  showToast(`수량을 ${item.qty}개로 변경했습니다.`, "info", 1600);
});
/* =========================================================
 * PC: [시안 추가] 버튼을 오른쪽 시안 리스트 위로
 * - 왼쪽 맨 아래에 있으면 스크롤해야 보여서, PC 폭(769px 이상)에서는 버튼 줄을
 *   시안 리스트 패널 맨 위로 옮김. 모바일은 원래 자리(아래 고정 바)로 되돌림
 *   (같은 버튼을 옮기는 거라 비활성/문구/클릭 동작은 그대로)
========================================================= */
(() => {
  const bar = document.querySelector(".editorActionBar");
  const cartFrame = document.querySelector(".cartStepFrame");
  if (!bar || !cartFrame) return;

  const home = bar.parentElement;
  const homeNext = bar.nextSibling;
  const pcQuery = window.matchMedia("(min-width: 769px)");

  const place = () => {
    if (pcQuery.matches) {
      if (bar.parentElement !== cartFrame) cartFrame.insertBefore(bar, cartFrame.firstChild);
      bar.classList.add("isInCartPanel");
    } else {
      if (bar.parentElement !== home) home.insertBefore(bar, homeNext);
      bar.classList.remove("isInCartPanel");
    }
  };

  place();
  pcQuery.addEventListener?.("change", place);
})();
