"use client";

import { useState, useEffect } from "react";

const DEFAULT_RATE_PER_LB = 7.99;
const DEFAULT_SERVICE_PERCENT = 10;
const DEFAULT_BDT_RATE = 110;
const GRAMS_PER_LB = 453.592;

// Fixed packaging additions, in grams
const SHIPPING_BAG_GRAMS = 15; // poly mailer / shipping bag
const BUBBLE_WRAP_GRAMS = 25; // bubble wrap

export default function ShipCalcV2() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [ratePerLb, setRatePerLb] = useState(DEFAULT_RATE_PER_LB);
  const [servicePercent, setServicePercent] = useState(DEFAULT_SERVICE_PERCENT);
  const [bdtRate, setBdtRate] = useState(DEFAULT_BDT_RATE);
  const [otherFee, setOtherFee] = useState(0);
  const [otherFeeLabel, setOtherFeeLabel] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  const [manualOverride, setManualOverride] = useState(false);
  const [manualGrams, setManualGrams] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("uspree-settings");
      if (saved) {
        const s = JSON.parse(saved);
        setRatePerLb(s.ratePerLb ?? DEFAULT_RATE_PER_LB);
        setServicePercent(s.servicePercent ?? DEFAULT_SERVICE_PERCENT);
        setBdtRate(s.bdtRate ?? DEFAULT_BDT_RATE);
        setOtherFee(s.otherFee ?? 0);
        setOtherFeeLabel(s.otherFeeLabel ?? "");
      }
    } catch (e) {}
  }, []);

  const persist = (next) => {
    try {
      localStorage.setItem("uspree-settings", JSON.stringify(next));
    } catch (e) {}
  };

  const updateSetting = (key, value) => {
    const next = {
      ratePerLb: key === "ratePerLb" ? value : ratePerLb,
      servicePercent: key === "servicePercent" ? value : servicePercent,
      bdtRate: key === "bdtRate" ? value : bdtRate,
      otherFee: key === "otherFee" ? value : otherFee,
      otherFeeLabel: key === "otherFeeLabel" ? value : otherFeeLabel,
    };
    if (key === "ratePerLb") setRatePerLb(value);
    if (key === "servicePercent") setServicePercent(value);
    if (key === "bdtRate") setBdtRate(value);
    if (key === "otherFee") setOtherFee(value);
    if (key === "otherFeeLabel") setOtherFeeLabel(value);
    persist(next);
  };

  const calculate = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    setManualOverride(false);
    setManualGrams("");

    try {
      const response = await fetch("/api/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const parsed = await response.json();
      if (!response.ok || parsed.error) throw new Error(parsed.error || "failed");
      setResult(parsed);
    } catch (err) {
      setError("Couldn't get a result. Try pasting more detail (product name + key specs), then try again.");
    }
    setLoading(false);
  };

  // === core calculation ===
  const getFinalGrams = () => {
    if (!result) return null;
    if (manualOverride && manualGrams !== "") {
      return { min: parseFloat(manualGrams), max: parseFloat(manualGrams) };
    }
    const itemMin = result.item_weight_grams_min + SHIPPING_BAG_GRAMS + BUBBLE_WRAP_GRAMS;
    const itemMax = result.item_weight_grams_max + SHIPPING_BAG_GRAMS + BUBBLE_WRAP_GRAMS;
    return { min: itemMin, max: itemMax };
  };

  const finalGrams = getFinalGrams();

  const computeCosts = () => {
    if (!finalGrams) return null;
    const lbMin = finalGrams.min / GRAMS_PER_LB;
    const lbMax = finalGrams.max / GRAMS_PER_LB;

    const shipMin = lbMin * ratePerLb;
    const shipMax = lbMax * ratePerLb;

    const serviceMin = shipMin * (servicePercent / 100);
    const serviceMax = shipMax * (servicePercent / 100);

    const otherMin = otherFee || 0;
    const otherMax = otherFee || 0;

    const totalUsdMin = shipMin + serviceMin + otherMin;
    const totalUsdMax = shipMax + serviceMax + otherMax;

    const totalBdtMin = totalUsdMin * bdtRate;
    const totalBdtMax = totalUsdMax * bdtRate;

    return {
      lbMin, lbMax, shipMin, shipMax, serviceMin, serviceMax,
      otherMin, otherMax, totalUsdMin, totalUsdMax, totalBdtMin, totalBdtMax,
    };
  };

  const costs = computeCosts();
  const fmt = (n) => (n === undefined || n === null || isNaN(n) ? "—" : n.toFixed(2));
  const fmtBdt = (n) => (n === undefined || n === null || isNaN(n) ? "—" : Math.round(n).toLocaleString());

  return (
    <div style={{
      minHeight: "100vh", background: "#0a0a0f",
      backgroundImage: "radial-gradient(ellipse at 20% 20%, rgba(0,180,255,0.07) 0%, transparent 60%), radial-gradient(ellipse at 80% 80%, rgba(120,0,255,0.07) 0%, transparent 60%)",
      fontFamily: "'DM Mono', 'Courier New', monospace", color: "#e8e8f0",
      display: "flex", flexDirection: "column", alignItems: "center",
    }}>
      {/* Header */}
      <div style={{
        width: "100%", borderBottom: "1px solid rgba(255,255,255,0.07)",
        padding: "24px 28px 18px", display: "flex", alignItems: "center", gap: 14, boxSizing: "border-box",
      }}>
        <div style={{
          width: 36, height: 36, background: "linear-gradient(135deg, #00b4ff, #7c3aed)",
          borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0,
        }}>📦</div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: "0.03em", color: "#fff" }}>USpree Shipping Calculator</div>
          <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.35)", letterSpacing: "0.07em", marginTop: 2 }}>
            USA → BANGLADESH
          </div>
        </div>
        <button
          onClick={() => setShowSettings(!showSettings)}
          style={{
            marginLeft: "auto", background: showSettings ? "rgba(0,180,255,0.15)" : "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: "#fff",
            padding: "8px 14px", fontSize: 11, fontFamily: "inherit", letterSpacing: "0.05em", cursor: "pointer",
          }}
        >
          ⚙ SETTINGS
        </button>
      </div>

      <div style={{ width: "100%", maxWidth: 680, padding: "28px 22px", boxSizing: "border-box" }}>

        {/* Settings */}
        {showSettings && (
          <div style={{
            marginBottom: 24, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.10)",
            borderRadius: 14, padding: "20px 22px",
          }}>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", letterSpacing: "0.1em", marginBottom: 16 }}>
              RATES & FEES
            </div>
            <SettingRow label="Rate per lb ($)" value={ratePerLb} onChange={(v) => updateSetting("ratePerLb", v)} step={0.01} />
            <SettingRow label="Service charge (%)" value={servicePercent} onChange={(v) => updateSetting("servicePercent", v)} step={1} />
            <SettingRow label="USD → BDT rate" value={bdtRate} onChange={(v) => updateSetting("bdtRate", v)} step={1} />

            <div style={{ height: 1, background: "rgba(255,255,255,0.08)", margin: "16px 0" }} />

            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", letterSpacing: "0.1em", marginBottom: 12 }}>
              OTHER (CUSTOM FEE)
            </div>
            <div style={{ marginBottom: 10 }}>
              <input
                type="text"
                placeholder="Label (e.g. handling fee) — optional"
                value={otherFeeLabel}
                onChange={(e) => updateSetting("otherFeeLabel", e.target.value)}
                style={{
                  width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: 6, padding: "8px 10px", color: "#fff", fontSize: 12.5, fontFamily: "inherit", outline: "none", boxSizing: "border-box",
                }}
              />
            </div>
            <SettingRow label="Amount ($)" value={otherFee} onChange={(v) => updateSetting("otherFee", v)} step={0.5} />

            <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.3)", marginTop: 10, lineHeight: 1.6 }}>
              💡 Saved automatically on this device.
            </div>
          </div>
        )}

        {/* Input */}
        <div style={{ marginBottom: 18 }}>
          <label style={{ display: "block", fontSize: 11, letterSpacing: "0.1em", color: "rgba(255,255,255,0.4)", marginBottom: 10 }}>
            PASTE PRODUCT NAME OR LINK
          </label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a product name, listing, or URL..."
            rows={4}
            style={{
              width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.10)",
              borderRadius: 12, padding: "16px 18px", color: "#e8e8f0", fontSize: 13, fontFamily: "inherit",
              lineHeight: 1.7, resize: "vertical", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>

        <button
          onClick={calculate}
          disabled={loading || !input.trim()}
          style={{
            width: "100%", padding: "15px",
            background: loading ? "rgba(0,180,255,0.15)" : "linear-gradient(135deg, #00b4ff, #7c3aed)",
            border: "none", borderRadius: 10, color: "#fff", fontSize: 13, fontFamily: "inherit",
            fontWeight: 700, letterSpacing: "0.1em",
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            opacity: !input.trim() ? 0.5 : 1,
          }}
        >
          {loading ? "⏳ CALCULATING..." : "⚡ CALCULATE"}
        </button>

        {error && <div style={{ marginTop: 14, color: "#ff5252", fontSize: 13, textAlign: "center" }}>{error}</div>}

        {/* Result */}
        {result && costs && (
          <div style={{
            marginTop: 28, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 16, overflow: "hidden",
          }}>
            <div style={{ padding: "16px 22px", borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(0,180,255,0.05)" }}>
              <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.35)", letterSpacing: "0.1em", marginBottom: 4 }}>PRODUCT</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>{result.product_name}</div>
            </div>

            {/* Customs warning */}
            {result.needs_customs_warning && (
              <div style={{
                padding: "14px 22px", background: "rgba(255,179,0,0.12)", borderBottom: "1px solid rgba(255,179,0,0.25)",
                display: "flex", gap: 10, alignItems: "flex-start",
              }}>
                <span style={{ fontSize: 16 }}>⚠️</span>
                <div style={{ fontSize: 12.5, color: "#ffb300", lineHeight: 1.6 }}>
                  Customs duty may apply for this product{result.warning_category ? ` (${result.warning_category})` : ""}.
                  Contact USpree support for details.
                </div>
              </div>
            )}

            {/* Weight */}
            <div style={{ padding: "18px 22px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.35)", letterSpacing: "0.1em", marginBottom: 14 }}>
                WEIGHT (GRAMS)
              </div>

              {!manualOverride ? (
                <>
                  <Row label="Item weight" min={result.item_weight_grams_min} max={result.item_weight_grams_max} unit="g" />
                  <Row label="Shipping bag" min={SHIPPING_BAG_GRAMS} max={SHIPPING_BAG_GRAMS} unit="g" accent="rgba(0,180,255,0.7)" />
                  <Row label="Bubble wrap" min={BUBBLE_WRAP_GRAMS} max={BUBBLE_WRAP_GRAMS} unit="g" accent="rgba(0,180,255,0.7)" />
                  <Divider />
                  <Row label="Final packed weight" min={finalGrams.min} max={finalGrams.max} unit="g" bold accent="#fff" />
                </>
              ) : (
                <Row label="Manual weight (override)" min={finalGrams.min} max={finalGrams.max} unit="g" bold accent="#fff" />
              )}

              <div style={{ marginTop: 14 }}>
                {!manualOverride ? (
                  <button
                    onClick={() => setManualOverride(true)}
                    style={{
                      background: "none", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 6,
                      color: "rgba(255,255,255,0.5)", fontSize: 11, fontFamily: "inherit", padding: "6px 12px", cursor: "pointer",
                    }}
                  >
                    ✏️ Override weight manually
                  </button>
                ) : (
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      type="number"
                      placeholder="grams"
                      value={manualGrams}
                      onChange={(e) => setManualGrams(e.target.value)}
                      style={{
                        width: 100, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)",
                        borderRadius: 6, padding: "6px 10px", color: "#fff", fontSize: 12.5, fontFamily: "inherit", outline: "none",
                      }}
                    />
                    <button
                      onClick={() => { setManualOverride(false); setManualGrams(""); }}
                      style={{
                        background: "none", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 6,
                        color: "rgba(255,255,255,0.5)", fontSize: 11, fontFamily: "inherit", padding: "6px 12px", cursor: "pointer",
                      }}
                    >
                      Reset to estimate
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Cost */}
            <div style={{ padding: "18px 22px" }}>
              <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.35)", letterSpacing: "0.1em", marginBottom: 14 }}>
                COST
              </div>
              <Row label={`Shipping ($${ratePerLb}/lb × ${fmt(costs.lbMin)}–${fmt(costs.lbMax)} lb)`} min={costs.shipMin} max={costs.shipMax} unit="$" isMoney />
              <Row label={`Service charge (${servicePercent}%)`} min={costs.serviceMin} max={costs.serviceMax} unit="$" isMoney />
              {otherFee > 0 && (
                <Row label={otherFeeLabel ? otherFeeLabel : "Other"} min={costs.otherMin} max={costs.otherMax} unit="$" isMoney />
              )}
              <Divider />
              <Row label="Total (USD)" min={costs.totalUsdMin} max={costs.totalUsdMax} unit="$" isMoney bold accent="#00b4ff" />
              <div style={{ marginTop: 10 }}>
                <Row label="Total (BDT)" min={costs.totalBdtMin} max={costs.totalBdtMax} unit="৳" isMoney bold accent="#fff" isBdt />
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 3px; }
      `}</style>
    </div>
  );
}

function Row({ label, min, max, unit, bold, accent, isMoney, isBdt }) {
  const fmt = (n) => (n === undefined || n === null || isNaN(n) ? "—" : n.toFixed(2));
  const fmtBdt = (n) => (n === undefined || n === null || isNaN(n) ? "—" : Math.round(n).toLocaleString());
  let display;
  if (isBdt) {
    display = `৳${fmtBdt(min)} – ৳${fmtBdt(max)}`;
  } else if (isMoney) {
    display = `$${fmt(min)} – $${fmt(max)}`;
  } else {
    display = `${Math.round(min)} – ${Math.round(max)} ${unit}`;
  }
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
      <span style={{ fontSize: 12.5, color: bold ? "#fff" : "rgba(255,255,255,0.5)", fontWeight: bold ? 700 : 400 }}>{label}</span>
      <span style={{ fontSize: bold ? 14.5 : 12.5, fontWeight: bold ? 800 : 600, color: accent || "rgba(255,255,255,0.7)", letterSpacing: "0.02em" }}>
        {display}
      </span>
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: "rgba(255,255,255,0.07)", margin: "10px 0" }} />;
}

function SettingRow({ label, value, onChange, step }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
      <span style={{ fontSize: 12.5, color: "rgba(255,255,255,0.6)" }}>{label}</span>
      <input
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        style={{
          width: 90, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: 6, padding: "6px 10px", color: "#fff", fontSize: 13, fontFamily: "inherit", textAlign: "right", outline: "none",
        }}
      />
    </div>
  );
}
