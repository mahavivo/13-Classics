(() => {
  const root = document.documentElement;
  const panel = document.getElementById('scan-panel');
  if (!panel) return;
  const image = document.getElementById('scan-image');
  const title = document.getElementById('scan-title');
  const original = document.getElementById('scan-source');
  const failure = document.getElementById('scan-failure');
  const closeButton = document.getElementById('scan-close');
  const viewport = document.getElementById('scan-viewport');
  const zoomOut = document.getElementById('scan-zoom-out');
  const zoomReset = document.getElementById('scan-zoom-reset');
  const zoomIn = document.getElementById('scan-zoom-in');
  const zoomValue = document.getElementById('scan-zoom-value');
  const previous = document.getElementById('scan-prev');
  const next = document.getElementById('scan-next');
  const [leaves, spreads] = window.scanPages;
  const minZoom = 50;
  const maxZoom = 500;
  const step = 25;
  const previewWidths = [1920, 960];
  let active = null;
  let opener = null;
  let current = -1;
  let zoom = 100;
  let baseImage = '';
  let imageSources = [];
  let sourceIndex = 0;
  let highResolutionRequest = null;
  let drag = null;

  function scanUrl(width) {
    return baseImage.replace(/(\/page\d+-)\d+px-/, (_, prefix) => `${prefix}${width}px-`);
  }

  function upgradeImage() {
    if (highResolutionRequest) return;
    const request = new Image();
    highResolutionRequest = request;
    request.addEventListener('load', () => {
      if (highResolutionRequest !== request) return;
      image.src = request.src;
    }, {once: true});
    request.src = scanUrl(3840);
  }

  function changeZoom(value, anchor) {
    const nextZoom = Math.max(minZoom, Math.min(maxZoom, Math.round(value)));
    const ratio = nextZoom / zoom;
    const {clientWidth, clientHeight, scrollLeft, scrollTop} = viewport;
    zoom = nextZoom;
    zoomValue.textContent = `${zoom}%`;
    image.style.setProperty('--scan-scale', `${zoom}%`);
    zoomOut.disabled = zoom <= minZoom;
    zoomIn.disabled = zoom >= maxZoom;
    if (anchor === null) {
      viewport.scrollTo(0, 0);
    } else {
      const [x, y] = anchor ?? [clientWidth / 2, clientHeight / 2];
      viewport.scrollTo((scrollLeft + x) * ratio - x, (scrollTop + y) * ratio - y);
    }
    if (zoom > 100) upgradeImage();
  }

  function endDrag() {
    if (!drag) return;
    const {id} = drag;
    drag = null;
    viewport.classList.remove('is-panning');
    if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
  }

  function close() {
    endDrag();
    panel.hidden = true;
    root.classList.remove('scan-open');
    active?.removeAttribute('aria-current');
    opener?.focus({preventScroll: true});
    active = null;
    opener = null;
  }

  function showLeaf(index) {
    current = index;
    const [number, label, spread] = leaves[index];
    const [imageUrl, sourceUrl] = spreads[spread];
    const right = label.endsWith('a');
    endDrag();
    active?.removeAttribute('aria-current');
    active = document.getElementById(`scan-${number}`)?.querySelector('a');
    active?.setAttribute('aria-current', 'true');
    title.textContent = `${label} · ${right ? '右頁' : '左頁'}`;
    image.alt = title.textContent;
    image.hidden = false;
    viewport.hidden = false;
    failure.hidden = true;
    original.href = sourceUrl;
    previous.disabled = index === 0;
    next.disabled = index === leaves.length - 1;
    panel.hidden = false;
    root.classList.add('scan-open');
    if (baseImage !== imageUrl) {
      baseImage = imageUrl;
      highResolutionRequest = null;
      imageSources = previewWidths.map(scanUrl);
      sourceIndex = 0;
      image.src = imageSources[sourceIndex];
      changeZoom(100, null);
    } else if (sourceIndex === imageSources.length && !image.naturalWidth) {
      showFailure();
    } else if (zoom > 100) {
      viewport.scrollLeft = right ? viewport.scrollWidth - viewport.clientWidth : 0;
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('.scan-break a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const page = Number(link.parentElement.id.slice('scan-'.length));
    const index = leaves.findIndex(([number]) => number === page);
    if (index < 0) return;
    event.preventDefault();
    opener = link;
    showLeaf(index);
    closeButton.focus({preventScroll: true});
  });
  function showFailure() {
    if (sourceIndex < imageSources.length && image.src === highResolutionRequest?.src) {
      image.src = imageSources[sourceIndex];
      return;
    }
    if (sourceIndex + 1 < imageSources.length) {
      sourceIndex += 1;
      image.src = imageSources[sourceIndex];
      return;
    }
    sourceIndex = imageSources.length;
    image.hidden = true;
    viewport.hidden = true;
    failure.hidden = false;
  }
  image.addEventListener('load', () => {
    image.hidden = false;
    viewport.hidden = false;
    failure.hidden = true;
  });
  image.addEventListener('error', showFailure);
  viewport.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    const {left, top} = viewport.getBoundingClientRect();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
      event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientHeight : 1;
    const delta = Math.max(-160, Math.min(160, event.deltaY * unit));
    changeZoom(zoom * Math.exp(-delta * .002), [event.clientX - left, event.clientY - top]);
  }, {passive: false});
  viewport.addEventListener('pointerdown', event => {
    if (event.target !== image || event.button !== 0 || event.pointerType === 'touch' || drag) return;
    if (viewport.scrollWidth <= viewport.clientWidth && viewport.scrollHeight <= viewport.clientHeight) return;
    event.preventDefault();
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY,
            left: viewport.scrollLeft, top: viewport.scrollTop};
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-panning');
  });
  viewport.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    viewport.scrollTo(drag.left + drag.x - event.clientX, drag.top + drag.y - event.clientY);
  });
  viewport.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) endDrag();
  });
  zoomOut.addEventListener('click', () => changeZoom(zoom - step));
  zoomReset.addEventListener('click', () => changeZoom(100, null));
  zoomIn.addEventListener('click', () => changeZoom(zoom + step));
  previous.addEventListener('click', () => {
    showLeaf(current - 1);
    if (previous.disabled) next.focus();
  });
  next.addEventListener('click', () => {
    showLeaf(current + 1);
    if (next.disabled) previous.focus();
  });
  closeButton.addEventListener('click', () => close());
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) close();
  });
})();
