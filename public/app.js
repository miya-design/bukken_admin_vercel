(function () {
  const data = window.APP_DATA;
  const fmt1 = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const fmt2 = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const state = { prefecture: "", municipality: "", detailKey: "", rankSort: "none", plotMode: "m2", currentTopIndex: 0, touchStartX: null, leafletMap: null, leafletLayer: null, topLeafletMap: null };

  function formatNum(value, digits = 2) {
    if (value === null || value === undefined || value === "") return "";
    return digits === 1 ? fmt1.format(value) : fmt2.format(value);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function linkNode(url) {
    if (!url) return "";
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = "Athome";
    return a;
  }

  function renderPlotDetail(row) {
    const root = document.getElementById("plotDetail");
    root.innerHTML = "";
    if (!row) {
      root.textContent = "点をクリックすると概要を表示します。";
      return;
    }
    const box = document.createElement("div");
    box.className = "subtle";
    box.innerHTML =
      `<strong>${row.address || "空欄"}</strong><br>` +
      `受信日: ${row.received_at}<br>` +
      `価格: ${formatNum(row.price_man, 1)} 万円<br>` +
      `建物㎡単価: ${formatNum(row.building_m2_unit)} 万円/㎡<br>` +
      `土地面積: ${formatNum(row.land_area, 2)} ㎡<br>`;
    root.appendChild(box);
    if (row.url) {
      root.appendChild(linkNode(row.url));
    }
  }

  function municipalityNode(prefecture, municipality) {
    if (!municipality) return "未抽出";
    const a = document.createElement("a");
    a.href = "#municipalityPanel";
    a.textContent = municipality;
    a.addEventListener("click", (e) => {
      e.preventDefault();
      state.detailKey = `${prefecture}|${municipality}`;
      renderMunicipalityDetail();
      document.getElementById("municipalityPanel").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return a;
  }

  function mapLinks(row) {
    const links = [];
    if (row.url) {
      links.push({ href: row.url, label: "Athome" });
    }
    if (row.lat !== null && row.lon !== null) {
      links.push({ href: `https://www.google.com/maps?q=${row.lat},${row.lon}`, label: "Google Maps" });
    } else if (row.address) {
      const q = encodeURIComponent(row.address);
      links.push({ href: `https://www.google.com/maps/search/${q}`, label: "Google Maps" });
    }
    return links;
  }

  async function updateConfirm(row, value, statusNode) {
    statusNode.textContent = "保存中...";
    try {
      const res = await fetch("/api/update-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ record_id: row.record_id, confirm: value }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      row.status = value;
      statusNode.textContent = "保存しました";
      setTimeout(() => { statusNode.textContent = ""; }, 2000);
    } catch (err) {
      statusNode.textContent = "保存失敗";
    }
  }

  function renderTopMap(row) {
    const root = document.getElementById("topMap");
    if (state.topLeafletMap) {
      state.topLeafletMap.remove();
      state.topLeafletMap = null;
    }
    root.innerHTML = "";
    if (row.lat === null || row.lon === null) return;
    const mapEl = document.createElement("div");
    mapEl.className = "top-map-frame";
    root.appendChild(mapEl);
    const map = L.map(mapEl, { zoomControl: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    const marker = L.circleMarker([row.lat, row.lon], {
      radius: 8,
      color: "#0b6e4f",
      weight: 1,
      fillColor: "#0b6e4f",
      fillOpacity: 0.8,
    }).addTo(map);
    marker.bindPopup(`${row.address || "空欄"}<br>${formatNum(row.price_man, 1)} 万円`);
    map.setView([row.lat, row.lon], 15);
    state.topLeafletMap = map;
  }

  function buildTable(columns, rows) {
    const wrap = el("div", "table-scroll");
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const trh = document.createElement("tr");
    columns.forEach((col) => trh.appendChild(el("th", "", col.label)));
    thead.appendChild(trh);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      columns.forEach((col) => {
        const td = document.createElement("td");
        const value = col.render ? col.render(row[col.key], row) : row[col.key];
        if (value instanceof Node) td.appendChild(value);
        else td.textContent = value ?? "";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function renderMeta() {
    const root = document.getElementById("topProperty");
    const row = data.listings[state.currentTopIndex];
    root.innerHTML = "";
    if (!row) return;
    const card = el("div", "summary-card");
    const action = el("div", "summary-action");
    const select = document.createElement("select");
    data.confirmOptions.forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt;
      option.textContent = opt || "確認を選択";
      option.selected = (row.status || "") === opt;
      select.appendChild(option);
    });
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "確認を保存";
    const saveState = el("span", "subtle", "");
    button.addEventListener("click", () => updateConfirm(row, select.value, saveState));
    action.appendChild(select);
    action.appendChild(button);
    action.appendChild(saveState);
    card.appendChild(action);

    const grid = el("div", "summary-grid");
    const items = [
      ["受信日", row.received_at],
      ["市区町村", null],
      ["価格", row.price_man ? `${formatNum(row.price_man, 1)} 万円` : ""],
      ["建物㎡単価", row.building_m2_unit ? `${formatNum(row.building_m2_unit)} 万円/㎡` : ""],
      ["市町村平均", row.municipality_mean_m2_unit ? `${formatNum(row.municipality_mean_m2_unit)} 万円/㎡` : ""],
      ["建物面積", row.building_area ? `${formatNum(row.building_area, 2)} ㎡` : ""],
      ["土地面積", row.land_area ? `${formatNum(row.land_area, 2)} ㎡` : ""],
      ["確認", row.status || "なし"],
      ["メモ", row.note || "なし"],
      ["所在地", row.address || "空欄"],
    ];
    items.forEach(([k, v]) => {
      const item = el("div", "summary-item");
      item.appendChild(el("span", "k", k));
      if (k === "市区町村") {
        const box = el("span", "v");
        const node = municipalityNode(row.prefecture, row.municipality);
        if (node instanceof Node) box.appendChild(node);
        else box.textContent = node;
        item.appendChild(box);
      } else {
        item.appendChild(el("span", "v", v));
      }
      grid.appendChild(item);
    });
    card.appendChild(grid);
    const links = el("div", "summary-links");
    mapLinks(row).forEach((item) => {
      const a = document.createElement("a");
      a.href = item.href;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.textContent = item.label;
      links.appendChild(a);
    });
    const footer = el("div", "summary-footer");
    footer.appendChild(links);
    const rank = el("div", "summary-rank");
    rank.appendChild(el("span", "label", "市町村内順位"));
    rank.appendChild(el("span", "value", row.municipality_rank ? `${row.municipality_rank}` : "-"));
    rank.appendChild(el("span", "sub", row.municipality_total ? `/ ${row.municipality_total}` : ""));
    footer.appendChild(rank);
    card.appendChild(footer);
    root.appendChild(card);
    renderTopMap(row);
    document.getElementById("swipeMeta").textContent = `${state.currentTopIndex + 1} / ${data.listings.length}`;
    renderSwipeIndicators();
    const appLink = document.getElementById("appsheetLink");
    if (appLink && data.appsheetUrl) appLink.href = data.appsheetUrl;
  }

  function renderSwipeIndicators() {
    const root = document.getElementById("swipeIndicators");
    root.innerHTML = "";
    const maxDots = Math.min(10, data.listings.length);
    for (let i = 0; i < maxDots; i += 1) {
      const dot = el("div", `swipe-dot${i === (state.currentTopIndex % maxDots) ? " active" : ""}`);
      root.appendChild(dot);
    }
  }

  function moveTopCard(delta) {
    const count = data.listings.length;
    state.currentTopIndex = (state.currentTopIndex + delta + count) % count;
    renderMeta();
  }

  function bindTopSwipe() {
    document.getElementById("prevCard").addEventListener("click", () => moveTopCard(-1));
    document.getElementById("nextCard").addEventListener("click", () => moveTopCard(1));
    const root = document.getElementById("topProperty");
    root.addEventListener("touchstart", (e) => {
      state.touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });
    root.addEventListener("touchend", (e) => {
      if (state.touchStartX === null) return;
      const diff = e.changedTouches[0].clientX - state.touchStartX;
      state.touchStartX = null;
      if (Math.abs(diff) < 40) return;
      if (diff < 0) moveTopCard(1);
      else moveTopCard(-1);
    }, { passive: true });
  }

  function renderLatestTable() {
    const rows = data.listings.slice(0, 5);
    const columns = [
      { key: "received_at", label: "受信日" },
      { key: "municipality", label: "市区町村", render: (_, row) => municipalityNode(row.prefecture, row.municipality) },
      { key: "address", label: "所在地", render: (v) => v || "空欄" },
      { key: "price_man", label: "価格", render: (v) => formatNum(v, 1) },
      { key: "building_m2_unit", label: "建物㎡単価", render: (v) => formatNum(v) },
      {
        key: "municipality_rank",
        label: "市区町村内順位",
        render: (_, row) => (row.municipality_rank ? `${row.municipality_rank} / ${row.municipality_total}` : "-"),
      },
      { key: "municipality_mean_m2_unit", label: "市区町村平均㎡単価", render: (v) => formatNum(v) },
      { key: "url", label: "リンク", render: (v) => linkNode(v) },
    ];
    const root = document.getElementById("latestTable");
    root.innerHTML = "";
    root.appendChild(buildTable(columns, rows));
  }

  function renderMunicipalityFilter() {
    const prefSelect = document.getElementById("prefectureSelect");
    const select = document.getElementById("municipalitySelect");
    const prefs = [...new Set(data.listings.map((row) => row.prefecture).filter(Boolean))].sort();
    prefs.forEach((prefecture) => {
      const option = document.createElement("option");
      option.value = prefecture;
      option.textContent = prefecture;
      prefSelect.appendChild(option);
    });
    prefSelect.addEventListener("change", (e) => {
      state.prefecture = e.target.value;
      state.municipality = "";
      renderMunicipalityOptions();
      renderListTable();
    });
    select.addEventListener("change", (e) => {
      state.municipality = e.target.value;
      const key = Object.keys(data.municipalityDetails).find((item) => item === `${state.prefecture}|${state.municipality}` || item.endsWith(`|${state.municipality}`));
      if (key) state.detailKey = key;
      renderListTable();
      renderMunicipalityDetail();
    });
    document.getElementById("rankSortSelect").addEventListener("change", (e) => {
      state.rankSort = e.target.value;
      renderListTable();
    });
    document.getElementById("plotModeSelect").addEventListener("change", (e) => {
      state.plotMode = e.target.value;
      renderMunicipalityDetail();
    });
    renderMunicipalityOptions();
  }

  function renderMunicipalityOptions() {
    const select = document.getElementById("municipalitySelect");
    select.innerHTML = '<option value="">すべて</option>';
    const options = [...new Set(
      data.listings
        .filter((row) => !state.prefecture || row.prefecture === state.prefecture)
        .map((row) => row.municipality)
        .filter(Boolean)
    )].sort();
    options.forEach((municipality) => {
      const option = document.createElement("option");
      option.value = municipality;
      option.textContent = municipality;
      select.appendChild(option);
    });
    select.value = state.municipality;
  }

  function renderListTable() {
    let rows = data.listings
      .filter((row) => !state.prefecture || row.prefecture === state.prefecture)
      .filter((row) => !state.municipality || row.municipality === state.municipality);
    if (state.rankSort !== "none") {
      rows = [...rows].sort((a, b) => {
        const ar = a.municipality_rank ?? Number.POSITIVE_INFINITY;
        const br = b.municipality_rank ?? Number.POSITIVE_INFINITY;
        if (state.rankSort === "asc") return ar - br || b.received_dt.localeCompare(a.received_dt);
        return br - ar || b.received_dt.localeCompare(a.received_dt);
      });
    }
    document.getElementById("listSummary").textContent = `表示件数 ${rows.length}`;
    const columns = [
      { key: "received_at", label: "受信日" },
      { key: "municipality", label: "市区町村", render: (_, row) => municipalityNode(row.prefecture, row.municipality) },
      { key: "address", label: "所在地", render: (v) => v || "空欄" },
      { key: "price_man", label: "価格", render: (v) => formatNum(v, 1) },
      { key: "building_area", label: "建物㎡", render: (v) => formatNum(v, 2) },
      { key: "building_m2_unit", label: "建物㎡単価", render: (v) => formatNum(v) },
      {
        key: "municipality_rank",
        label: "市区町村内順位",
        render: (_, row) => (row.municipality_rank ? `${row.municipality_rank} / ${row.municipality_total}` : "-"),
      },
      { key: "municipality_mean_m2_unit", label: "市区町村平均㎡単価", render: (v) => formatNum(v) },
      { key: "status", label: "確認" },
      { key: "note", label: "メモ" },
      { key: "url", label: "リンク", render: (v) => linkNode(v) },
    ];
    const root = document.getElementById("listTable");
    root.innerHTML = "";
    root.appendChild(buildTable(columns, rows.slice(0, 10)));
  }

  function renderMunicipalityDetail() {
    const keys = Object.keys(data.municipalityDetails).sort();
    if (!state.detailKey && data.latestListings.length) {
      const first = data.latestListings.find((row) => {
        const key = `${row.prefecture}|${row.municipality}`;
        return row.municipality && data.municipalityDetails[key] && data.municipalityDetails[key].has_map_points;
      }) || data.latestListings.find((row) => row.municipality);
      if (first) state.detailKey = `${first.prefecture}|${first.municipality}`;
    }
    const detail = data.municipalityDetails[state.detailKey] || data.municipalityDetails[keys[0]];
    if (!detail) return;
    state.detailKey = `${detail.prefecture}|${detail.municipality}`;
    document.getElementById("municipalityTitle").textContent = `${detail.municipality} 分析`;
    document.getElementById("municipalityMeta").textContent =
      `${detail.prefecture} / 件数 ${detail.count} / 平均 ${formatNum(detail.building_m2_mean_man)} 万円/㎡ / 中央値 ${formatNum(detail.building_m2_median_man)} 万円/㎡`;
    renderMunicipalityMapLinks(detail);
    renderMunicipalityScatter(detail);
    renderMunicipalityMap(detail);
    renderMunicipalityList(detail);
  }

  function renderMunicipalityMapLinks(detail) {
    const root = document.getElementById("municipalityMapLinks");
    root.innerHTML = "";
    const center = detail.map_center || {};
    const addressQuery = encodeURIComponent(`${detail.prefecture}${detail.municipality}`);
    const links = [];
    if (center.lat !== null && center.lon !== null && center.lat !== undefined && center.lon !== undefined) {
      links.push({
        href: `https://www.google.com/maps?q=${center.lat},${center.lon}`,
        label: "Google Maps",
      });
    } else {
      links.push({
        href: `https://www.google.com/maps/search/${addressQuery}`,
        label: "Google Maps",
      });
    }
    links.forEach((item, idx) => {
      const a = document.createElement("a");
      a.href = item.href;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.textContent = item.label;
      root.appendChild(a);
      if (idx < links.length - 1) root.appendChild(document.createTextNode(" / "));
    });
  }

  function renderMunicipalityScatter(detail) {
    const svg = document.getElementById("municipalityScatter");
    svg.innerHTML = "";
    renderPlotDetail(null);
    const rows = detail.listings.filter((row) => (
      state.plotMode === "m2"
        ? row.building_m2_unit !== null
        : row.price_man !== null && row.land_area !== null
    ));
    if (!rows.length) return;
    const width = 960;
    const height = 360;
    const margin = { top: 20, right: 20, bottom: 70, left: 64 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const xValues = rows.map((row, index) => (state.plotMode === "m2" ? index : row.land_area));
    const yValues = rows.map((row) => (state.plotMode === "m2" ? row.building_m2_unit : row.price_man));
    const minX = Math.min(...xValues);
    const maxX = Math.max(...xValues);
    const minY = Math.min(...yValues);
    const maxY = Math.max(...yValues);
    const xRange = maxX - minX || 1;
    const yRange = maxY - minY || 1;

    for (let i = 0; i < 5; i += 1) {
      const yVal = minY + (yRange * i) / 4;
      const y = margin.top + innerHeight - (innerHeight * (yVal - minY)) / yRange;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(margin.left));
      line.setAttribute("x2", String(width - margin.right));
      line.setAttribute("y1", String(y));
      line.setAttribute("y2", String(y));
      line.setAttribute("class", "grid");
      svg.appendChild(line);
      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("x", "8");
      label.setAttribute("y", String(y + 4));
      label.setAttribute("class", "tooltip");
      label.textContent = formatNum(yVal);
      svg.appendChild(label);
    }

    const xAxis = document.createElementNS("http://www.w3.org/2000/svg", "line");
    xAxis.setAttribute("x1", String(margin.left));
    xAxis.setAttribute("x2", String(width - margin.right));
    xAxis.setAttribute("y1", String(height - margin.bottom));
    xAxis.setAttribute("y2", String(height - margin.bottom));
    xAxis.setAttribute("class", "axis");
    svg.appendChild(xAxis);

    rows.forEach((row, index) => {
      const xVal = state.plotMode === "m2" ? index : row.land_area;
      const yVal = state.plotMode === "m2" ? row.building_m2_unit : row.price_man;
      const cx = margin.left + (innerWidth * (xVal - minX)) / xRange;
      const cy = margin.top + innerHeight - (innerHeight * (yVal - minY)) / yRange;
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", String(cx));
      circle.setAttribute("cy", String(cy));
      circle.setAttribute("r", "5");
      circle.setAttribute("class", "dot");
      circle.style.cursor = "pointer";
      const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
      title.textContent = state.plotMode === "m2"
        ? `${row.received_at}\n${row.address || "空欄"}\n${formatNum(row.building_m2_unit)} 万円/㎡`
        : `${row.received_at}\n${row.address || "空欄"}\n価格 ${formatNum(row.price_man, 1)} 万円\n土地面積 ${formatNum(row.land_area, 2)} ㎡`;
      circle.appendChild(title);
      circle.addEventListener("click", () => renderPlotDetail(row));
      svg.appendChild(circle);
      if (index % Math.max(1, Math.ceil(rows.length / 8)) === 0) {
        const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("x", String(cx));
        label.setAttribute("y", String(height - 14));
        label.setAttribute("class", "tooltip");
        label.setAttribute("text-anchor", "end");
        label.setAttribute("transform", `rotate(-35 ${cx} ${height - 14})`);
        label.textContent = state.plotMode === "m2" ? row.received_at : formatNum(row.land_area, 1);
        svg.appendChild(label);
      }
    });

    const xLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
    xLabel.setAttribute("x", String(width / 2));
    xLabel.setAttribute("y", String(height - 4));
    xLabel.setAttribute("text-anchor", "middle");
    xLabel.setAttribute("class", "tooltip");
    xLabel.textContent = state.plotMode === "m2" ? "受信順" : "土地面積 (㎡)";
    svg.appendChild(xLabel);
  }

  function renderMunicipalityMap(detail) {
    const root = document.getElementById("municipalityMap");
    const rows = detail.listings.filter((row) => row.lat !== null && row.lon !== null);
    root.innerHTML = "";
    if (!rows.length) {
      const text = el("div", "subtle", "位置情報がありません。上の地図リンクを利用してください。");
      root.appendChild(text);
      state.leafletMap = null;
      state.leafletLayer = null;
      return;
    }
    const mapEl = document.createElement("div");
    mapEl.className = "map-frame";
    root.appendChild(mapEl);
    const map = L.map(mapEl);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    const group = L.featureGroup();
    rows.forEach((row) => {
      const marker = L.circleMarker([row.lat, row.lon], {
        radius: 6,
        color: "#0b6e4f",
        weight: 1,
        fillColor: "#0b6e4f",
        fillOpacity: 0.7,
      });
      const linkHtml = row.url
        ? `<a href="${row.url}" target="_blank" rel="noreferrer">Athomeで開く</a>`
        : "";
      marker.bindPopup(
        `<strong>${row.address || "空欄"}</strong><br>` +
        `受信日: ${row.received_at}<br>` +
        `価格: ${formatNum(row.price_man, 1)} 万円<br>` +
        `建物㎡単価: ${formatNum(row.building_m2_unit)} 万円/㎡<br>` +
        linkHtml
      );
      marker.addTo(group);
    });
    group.addTo(map);
    map.fitBounds(group.getBounds(), { padding: [20, 20] });
    state.leafletMap = map;
    state.leafletLayer = group;
  }

  function renderMunicipalityList(detail) {
    const columns = [
      { key: "received_at", label: "受信日" },
      { key: "address", label: "所在地", render: (v) => v || "空欄" },
      { key: "price_man", label: "価格", render: (v) => formatNum(v, 1) },
      { key: "building_m2_unit", label: "建物㎡単価", render: (v) => formatNum(v) },
      {
        key: "municipality_rank",
        label: "市区町村内順位",
        render: (_, row) => (row.municipality_rank ? `${row.municipality_rank} / ${row.municipality_total}` : "-"),
      },
      { key: "url", label: "リンク", render: (v) => linkNode(v) },
    ];
    const root = document.getElementById("municipalityList");
    root.innerHTML = "";
    root.appendChild(buildTable(columns, detail.listings));
  }

  renderMeta();
  bindTopSwipe();
  renderLatestTable();
  renderMunicipalityFilter();
  renderListTable();
  renderMunicipalityDetail();
})();
