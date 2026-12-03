(() => {
  const projects = window.hardwareProjects;
  const byId = new Map(projects.map(project => [project.id, project]));
  const categories = ["录音与记忆", "AI 眼镜", "桌面陪伴", "跟拍与工作台", "宠物设备"];
  const firstLook = ["pettichat", "beni", "hidock", "birdbuddy", "yuno", "plaud"];
  const ordered = [...firstLook.map(id => byId.get(id)), ...projects.filter(project => !firstLook.includes(project.id))];
  const currency = { USD: "US$", HKD: "HK$", EUR: "€" };
  const number = new Intl.NumberFormat("en-US");
  const get = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, part => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[part]);
  const amount = project => currency[project.currency] + number.format(project.pledged);
  const pledgeLabel = project => project.status === "stopped" ? "终止前认缴" : "页面认缴";
  const projectLink = project => "#project-" + project.id;
  const link = (title, url) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(title)}</a>`;
  const badge = project => `<span class="badge" data-delivery="${escape(project.delivery)}">${escape(project.delivery)}</span>`;
  const displayPrice = project => project.price ? `${project.price} · ${project.priceType}` : "未核实同口径价格";

  let category = "";
  let selection = [];
  let panelType = "";
  let previousSection = location.hash.startsWith("#project-") ? "#catalog" : location.hash;
  let restoreFocus = null;

  const query = get("query");
  const status = get("status-filter");
  const sort = get("sort-filter");
  const categoryFilter = get("category-filter");
  const grid = get("product-grid");
  const panel = get("panel");
  const panelBody = get("panel-body");
  const comparisonButtons = [get("open-compare"), get("dock-compare")];

  function photo(project, lazy = true) {
    if (!project.photo) return "";
    return `<img src="assets/${escape(project.photo.file)}" alt="${escape(project.name)} 的公开产品宣传图"${lazy ? ' loading="lazy"' : ""} decoding="async">`;
  }

  function card(project) {
    const picture = photo(project);
    return `<article class="product-card">
      <a href="${projectLink(project)}" class="product-media${picture ? "" : " no-image"}" aria-label="查看 ${escape(project.name)} 详情">${picture || "暂无已核实产品图"}</a>
      <div class="card-content">
        <p class="card-meta"><span>${escape(project.category)} · ${escape(project.date)}</span>${badge(project)}</p>
        <h3><a href="${projectLink(project)}">${escape(project.name)}</a></h3>
        <p class="card-promise">${escape(project.promise)}</p>
        ${project.price ? `<p class="card-price"><strong>${escape(project.price)}</strong> <span>${escape(project.priceType)}</span></p>` : ""}
        <dl class="metrics">
          <div><dt>${pledgeLabel(project)}</dt><dd>${amount(project)}</dd></div>
          <div><dt>支持者</dt><dd>${number.format(project.backers)}</dd></div>
        </dl>
        <div class="card-actions"><a class="text-link" href="${projectLink(project)}">查看详情</a>${compareButton(project)}</div>
      </div>
    </article>`;
  }

  function compareButton(project) {
    return `<button class="button outline" type="button" data-select="${project.id}" aria-label="将 ${escape(project.name)} 加入或移出对比" aria-pressed="${selection.includes(project.id)}">${selection.includes(project.id) ? "已加入" : "加入对比"}</button>`;
  }

  function renderCatalog() {
    const tokens = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const onlyCurrency = { usd: "USD", hkd: "HKD" }[sort.value];
    const filtered = ordered.filter(project => {
      const searchable = [project.name, project.category, project.promise, project.audience, project.hardware, project.delivery, project.recurring, project.proof].join(" ").toLowerCase();
      return (!category || project.category === category)
        && (!status.value || project.status === status.value)
        && (!onlyCurrency || project.currency === onlyCurrency)
        && tokens.every(token => searchable.includes(token));
    });
    if (sort.value === "backers") filtered.sort((a, b) => b.backers - a.backers);
    if (onlyCurrency) filtered.sort((a, b) => b.pledged - a.pledged);
    if (sort.value === "date") {
      const ending = project => project.status === "stopped" ? "" : project.date;
      filtered.sort((a, b) => ending(b).localeCompare(ending(a)));
    }
    for (const button of categoryFilter.children) {
      button.setAttribute("aria-pressed", String(button.dataset.category === category));
    }
    grid.innerHTML = filtered.length ? filtered.map(card).join("") : '<p class="empty">没有符合条件的项目。试试其他关键词或清除筛选。</p>';
    const active = !!(category || status.value || query.value || sort.value !== "featured");
    get("results").textContent = `${filtered.length} / ${projects.length} 个案例${onlyCurrency ? " · 仅显示使用该币种的活动" : ""}`;
    get("reset").hidden = !active;
  }

  function renderChart() {
    const chosen = get("chart-category").value;
    const rows = projects.filter(project => project.status === "funded" && (!chosen || project.category === chosen))
      .sort((a, b) => b.backers - a.backers).slice(0, 6);
    get("chart-bars").innerHTML = rows.map(project => `<li>
      <a href="${projectLink(project)}">${escape(project.name)}</a>
      <div class="bar-track" aria-hidden="true"><div class="bar" style="--scale:${project.backers / rows[0].backers * 100}%"></div></div>
      <span class="bar-value">${number.format(project.backers)}</span>
    </li>`).join("");
  }

  function updateSelection(message) {
    for (const button of document.querySelectorAll("[data-select]")) {
      const selected = selection.includes(button.dataset.select);
      button.setAttribute("aria-pressed", String(selected));
      button.textContent = selected ? "已加入" : "加入对比";
    }
    for (const button of comparisonButtons) button.disabled = selection.length < 2;
    get("compare-count").textContent = selection.length;
    get("compare-dock").hidden = selection.length === 0;
    get("dock-status").textContent = message || (selection.length === 1 ? "已选 1 款，再选一款即可对比" : `已选 ${selection.length} / 3 款`);
  }

  function showPanel(kind, label, html, resetScroll = true) {
    panelType = kind;
    get("panel-label").textContent = label;
    panelBody.innerHTML = html;
    if (!panel.open) {
      restoreFocus = document.activeElement;
      panel.showModal();
    }
    if (resetScroll) {
      panel.scrollTop = 0;
      get("panel-title").focus({ preventScroll: true });
    }
    updateSelection();
  }

  function detail(project) {
    const relativePrice = displayPrice(project);
    const facts = [
      ["适合谁", project.audience],
      ["硬件承担的任务", project.hardware],
      [pledgeLabel(project), `${amount(project)} · ${number.format(project.backers)} 位支持者`],
      ["价格与口径", relativePrice],
      ["持续付费", project.recurring || "本次未核实"],
      ["交付或更新证据", project.proof],
      ["下一步核查", project.next]
    ];
    const media = project.photo
      ? `<figure>${photo(project, false)}<figcaption>${link("查看图片出处", project.photo.credit)}</figcaption></figure>`
      : '<p class="empty">暂无已核实产品图，可查看活动档案与演示记录。</p>';
    showPanel("detail", `${project.category} · ${project.date}`, `
      <h2 id="panel-title" tabindex="-1">${escape(project.name)}</h2>
      <p class="card-promise">${escape(project.promise)}</p>
      <div class="detail-layout">${media}
        <dl class="facts">${facts.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>
      </div>
      <section class="detail-links" aria-label="产品证据">
        <h3>原始出处</h3>
        <ul><li>${link(project.id === "ominous" ? "活动历史存档" : "Kickstarter 活动与演示", project.campaign)}</li>
          ${project.sources.map(([title, url]) => `<li>${link(title, url)}</li>`).join("")}</ul>
      </section>
      <div class="detail-footer">${compareButton(project)} <button class="button primary" type="button" data-open-comparison ${selection.length < 2 ? "disabled" : ""}>打开对比</button></div>
    `);
  }

  function clearProjectHash() {
    if (location.hash.startsWith("#project-")) {
      history.replaceState(null, "", location.pathname + location.search + previousSection);
    }
  }

  function showComparison(ids = selection, resetScroll = true) {
    if (!ids.length) {
      panel.close();
      return;
    }
    clearProjectHash();
    const rows = [
      ["用户任务", project => project.promise],
      ["适合谁", project => project.audience],
      ["硬件形态", project => project.hardware],
      ["支持者", project => number.format(project.backers) + (project.status === "stopped" ? "（终止前）" : "")],
      ["认缴", project => amount(project) + (project.status === "stopped" ? "（终止前）" : "")],
      ["价格", displayPrice],
      ["持续付费", project => project.recurring || "本次未核实"],
      ["交付证据", project => project.proof],
      ["下一步核查", project => project.next],
    ];
    const selected = ids.map(id => byId.get(id));
    const isPreset = ids !== selection;
    showPanel("compare", isPreset ? "路线样本对比" : "已选产品对比", `
      <h2 id="panel-title" tabindex="-1">并排看 ${selected.length} 个案例</h2>
      <p>认缴均为活动原币种，单件档位与零售价以各自标注为准。</p>
      <p class="compare-scroll-hint">左右滑动表格可看完整对比。</p>
      <div class="compare-wrap" tabindex="0" role="region" aria-label="可横向滚动的产品对比表">
        <table class="compare-table" style="--table-min:${90 + selected.length * 176}px">
          <thead><tr><th scope="col">维度</th>${selected.map(project => `<th scope="col"><a href="${projectLink(project)}">${escape(project.name)}</a>${isPreset ? "" : `<button class="plain-button" type="button" data-remove="${project.id}" aria-label="从对比移除 ${escape(project.name)}">移除</button>`}</th>`).join("")}</tr></thead>
          <tbody>${rows.map(([label, getter]) => `<tr><th scope="row">${label}</th>${selected.map(project => `<td>${escape(getter(project))}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div>
    `, resetScroll);
  }

  function routeHash() {
    const hash = location.hash;
    if (hash.startsWith("#project-")) {
      const project = byId.get(hash.slice("#project-".length));
      if (project) detail(project);
    } else {
      previousSection = hash;
      if (panel.open && panelType === "detail") panel.close();
    }
  }

  function calculateMargin() {
    const inputs = document.querySelectorAll(".cost-fields input");
    const result = get("margin");
    const valid = [...inputs].every(input => input.validity.valid && Number.isFinite(input.valueAsNumber));
    if (!valid) {
      result.textContent = "请补齐有效数字";
      result.classList.remove("negative");
      return;
    }
    const [price, build, delivery, support, ads, fee] = [...inputs].map(input => input.valueAsNumber);
    const margin = price * (1 - fee / 100) - build - delivery - support - ads;
    result.textContent = `${margin.toFixed(2)} / 台${price > 0 ? ` · ${(100 * margin / price).toFixed(1)}%` : ""}`;
    result.classList.toggle("negative", margin < 0);
  }

  categoryFilter.innerHTML = ["", ...categories].map(item => `<button class="chip" type="button" data-category="${item}">${item || "全部"}</button>`).join("");
  get("chart-category").addEventListener("change", renderChart);
  query.addEventListener("input", renderCatalog);
  for (const input of [status, sort]) input.addEventListener("change", renderCatalog);
  for (const form of document.querySelectorAll(".filters, .calculator")) form.addEventListener("submit", event => event.preventDefault());
  document.querySelector(".calculator").addEventListener("input", calculateMargin);
  get("reset").addEventListener("click", () => {
    category = "";
    query.value = "";
    status.value = "";
    sort.value = "featured";
    renderCatalog();
    query.focus();
  });
  for (const button of comparisonButtons) button.addEventListener("click", () => showComparison());
  get("clear-compare").addEventListener("click", () => {
    selection = [];
    updateSelection();
    query.focus();
  });
  panel.addEventListener("close", () => {
    if (panelType === "detail") clearProjectHash();
    panelType = "";
    if (restoreFocus?.isConnected && restoreFocus !== document.body) restoreFocus.focus({ preventScroll: true });
  });
  addEventListener("hashchange", routeHash);
  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-category")) {
      category = button.dataset.category;
      renderCatalog();
    }
    if (button.dataset.select) {
      const id = button.dataset.select;
      if (selection.includes(id)) selection = selection.filter(item => item !== id);
      else if (selection.length === 3) {
        if (panel.open) {
          get("panel-label").textContent = "已选满 3 款，请在对比中移除一款";
        } else {
          updateSelection("已选满 3 款，请先移除一款");
        }
        return;
      } else selection.push(id);
      updateSelection();
      const open = panel.querySelector("[data-open-comparison]");
      if (open) open.disabled = selection.length < 2;
    }
    if (button.dataset.preset) showComparison(button.dataset.preset.split(","));
    if (button.hasAttribute("data-open-comparison")) showComparison();
    if (button.dataset.remove) {
      selection = selection.filter(id => id !== button.dataset.remove);
      updateSelection();
      showComparison(selection, false);
      if (panel.open) (panel.querySelector("[data-remove]") || get("close-panel")).focus({ preventScroll: true });
    }
  });

  renderCatalog();
  renderChart();
  calculateMargin();
  routeHash();
})();
