/* =========
   Sports interest report - calculations & charts
   ========= */

function fmtPct(p, digits=1){
  return (p*100).toFixed(digits) + "%";
}
function fmtPP(p, digits=2){
  return (p*100).toFixed(digits) + " ポイント";
}
function fmtNum(x, digits=6){
  return Number(x).toFixed(digits);
}

function normalApproxOK(n, p){
  const a = n*p;
  const b = n*(1-p);
  // 目安：10以上（多くの教科書の基準）
  return { ok: (a>=10 && b>=10), a, b };
}

function compute(n1, p1, n2, p2){
  const d = p1 - p2;
  const varHat = (p1*(1-p1)/n1) + (p2*(1-p2)/n2);
  const se = Math.sqrt(varHat);
  const z = 1.96; // 95%（標準正規）
  const ciLow = d - z*se;
  const ciHigh = d + z*se;
  const zScore = d / se;

  const na1 = normalApproxOK(n1, p1);
  const na2 = normalApproxOK(n2, p2);

  const significant = (ciLow > 0) || (ciHigh < 0); // 0を含まない
  return {
    n1, p1, n2, p2,
    x1: n1*p1, x2: n2*p2,
    d, varHat, se, ciLow, ciHigh, zScore,
    na1, na2, significant
  };
}

function setText(id, value){
  const el = document.getElementById(id);
  if(el) el.textContent = value;
}

let barChart = null;

function renderBarChart(p2, p1){
  const ctx = document.getElementById("barChart");
  if(!ctx) return;

  const data = {
    labels: ["平成21年9月", "平成25年1月"],
    datasets: [{
      label: "「非常に関心がある」割合（%）",
      data: [p2*100, p1*100],
    }]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    scales: {
      y: { beginAtZero: true, max: 100, ticks: { callback: v => v + "%" } }
    },
    plugins: {
      legend: { display: true }
    }
  };

  if(barChart){
    barChart.data = data;
    barChart.options = options;
    barChart.update();
  }else{
    barChart = new Chart(ctx, { type: "bar", data, options });
  }
}

function drawCICanvas(ciLow, ciHigh, d){
  const canvas = document.getElementById("ciCanvas");
  if(!canvas) return;
  const ctx = canvas.getContext("2d");

  // Canvas resolution handling
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cssW = rect.width || 520;
  const cssH = rect.height || 220;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Determine axis range (include some margins)
  const minX = Math.min(ciLow, 0) - 0.02;
  const maxX = Math.max(ciHigh, 0) + 0.02;

  const padding = { left: 44, right: 20, top: 26, bottom: 34 };
  const W = cssW, H = cssH;
  const x0 = padding.left;
  const x1 = W - padding.right;
  const yMid = Math.floor((H - padding.bottom + padding.top)/2);

  function xMap(x){
    return x0 + (x - minX) * (x1 - x0) / (maxX - minX);
  }

  // Clear
  ctx.clearRect(0, 0, W, H);

  // Background grid / axis
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(35,49,79,1)";
  ctx.fillStyle = "rgba(170,178,197,1)";
  ctx.font = "12px system-ui, -apple-system, sans-serif";

  // Axis line
  ctx.beginPath();
  ctx.moveTo(x0, yMid);
  ctx.lineTo(x1, yMid);
  ctx.stroke();

  // Ticks
  const ticks = 6;
  for(let i=0; i<=ticks; i++){
    const tx = minX + (maxX - minX) * (i/ticks);
    const px = xMap(tx);
    ctx.beginPath();
    ctx.moveTo(px, yMid-6);
    ctx.lineTo(px, yMid+6);
    ctx.stroke();
    const label = (tx*100).toFixed(1);
    ctx.fillText(label, px-10, yMid+22);
  }
  ctx.fillText("差（ポイント）", x0, H-10);

  // Zero marker
  const pZero = xMap(0);
  ctx.strokeStyle = "rgba(122,162,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(pZero, padding.top);
  ctx.lineTo(pZero, H-padding.bottom);
  ctx.stroke();
  ctx.fillStyle = "rgba(122,162,255,0.9)";
  ctx.fillText("0", pZero+4, padding.top+12);

  // CI line
  const pL = xMap(ciLow);
  const pH = xMap(ciHigh);
  const pD = xMap(d);

  ctx.strokeStyle = "rgba(230,232,238,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pL, yMid);
  ctx.lineTo(pH, yMid);
  ctx.stroke();

  // CI caps
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pL, yMid-10);
  ctx.lineTo(pL, yMid+10);
  ctx.moveTo(pH, yMid-10);
  ctx.lineTo(pH, yMid+10);
  ctx.stroke();

  // Point estimate
  ctx.fillStyle = "rgba(125,255,176,0.95)";
  ctx.beginPath();
  ctx.arc(pD, yMid, 6, 0, Math.PI*2);
  ctx.fill();

  // Labels
  ctx.fillStyle = "rgba(170,178,197,1)";
  ctx.fillText("95%CI", x0, padding.top+10);
  ctx.fillText((ciLow*100).toFixed(2), pL-14, yMid-14);
  ctx.fillText((ciHigh*100).toFixed(2), pH-14, yMid-14);
  ctx.fillText("推定", pD-12, yMid+34);
}

function updateAll(){
  const n1 = Number(document.getElementById("n1").value);
  const p1 = Number(document.getElementById("p1").value);
  const n2 = Number(document.getElementById("n2").value);
  const p2 = Number(document.getElementById("p2").value);

  const r = compute(n1, p1, n2, p2);

  // Header cards
  setText("diff_pp", fmtPP(r.d, 2));
  setText("ci_pp", `${fmtPP(r.ciLow, 2)} 〜 ${fmtPP(r.ciHigh, 2)}`);

  if(r.significant){
    setText("conclusion", "差がある（有意）");
    setText("conclusion_hint", "95%信頼区間が 0 を含まないため（5%水準）");
  }else{
    setText("conclusion", "差があるとは言えない");
    setText("conclusion_hint", "95%信頼区間が 0 を含むため（5%水準）");
  }

  // Data tables
  setText("p1_pct", fmtPct(r.p1, 1));
  setText("p2_pct", fmtPct(r.p2, 1));
  setText("x1", `${r.x1.toFixed(1)} 人（近似）`);
  setText("x2", `${r.x2.toFixed(1)} 人（近似）`);

  // Summary table
  const okText = (r.na1.ok && r.na2.ok)
    ? `可（n1·p1=${r.na1.a.toFixed(1)}, n1·(1−p1)=${r.na1.b.toFixed(1)} / n2·p2=${r.na2.a.toFixed(1)}, n2·(1−p2)=${r.na2.b.toFixed(1)}）`
    : `注意（小標本の可能性）`;
  setText("normal_ok", okText);

  setText("mean_est", `点推定：d̂ = p̂1−p̂2 = ${r.d.toFixed(3)}（= ${(r.d*100).toFixed(1)}ポイント）`);
  setText("var_est", `Var(d̂) ≈ ${fmtNum(r.varHat, 8)}（SE=${r.se.toFixed(5)}）`);
  setText("ci_est", `(${r.ciLow.toFixed(5)}, ${r.ciHigh.toFixed(5)}) ＝ (${(r.ciLow*100).toFixed(2)}, ${(r.ciHigh*100).toFixed(2)})ポイント`);
  setText("sig_test", r.significant
    ? `差あり（z=${r.zScore.toFixed(2)}）`
    : `差なし（z=${r.zScore.toFixed(2)}）`
  );

  // Model answers (text)
  setText("ans1", `両標本で n·p と n·(1−p) が十分大きく（10以上）、比率差 p̂1−p̂2 は正規近似してよい。`);
  setText("ans2", `推定量 d̂=p̂1−p̂2 の期待値は E(d̂)=p1−p2（未知）。標本からの点推定は d̂=${r.d.toFixed(3)}（${(r.d*100).toFixed(1)}ポイント）。`);
  setText("ans3", `分散は Var(d̂)=p1(1−p1)/n1 + p2(1−p2)/n2。標本比率で近似すると Var(d̂)≈${r.varHat.toFixed(8)}（SE≈${r.se.toFixed(5)}）。`);
  setText("ans4", `95%信頼区間は d̂±1.96·SE = ${r.d.toFixed(5)}±${(1.96*r.se).toFixed(5)} → (${r.ciLow.toFixed(5)}, ${r.ciHigh.toFixed(5)})（= ${(r.ciLow*100).toFixed(2)}〜${(r.ciHigh*100).toFixed(2)}ポイント）。`);
  setText("ans5", `95%信頼区間が0を含まないため、5%水準で母比率差があると言える（平成25年1月の方が高い）。`);

  // Charts
  renderBarChart(r.p2, r.p1);
  drawCICanvas(r.ciLow, r.ciHigh, r.d);
}

// Bind events
window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("recalc").addEventListener("click", updateAll);
  ["n1","p1","n2","p2"].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener("change", updateAll);
    el.addEventListener("keyup", (e) => {
      if(e.key === "Enter") updateAll();
    });
  });

  // Initial render
  updateAll();

  // Redraw CI on resize
  window.addEventListener("resize", () => {
    const n1 = Number(document.getElementById("n1").value);
    const p1 = Number(document.getElementById("p1").value);
    const n2 = Number(document.getElementById("n2").value);
    const p2 = Number(document.getElementById("p2").value);
    const r = compute(n1, p1, n2, p2);
    drawCICanvas(r.ciLow, r.ciHigh, r.d);
  });
});
