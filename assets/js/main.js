{
  // --- Utilities ---
  const charToValue = (c) => {
    const up = c.toUpperCase();
    if (/[0-9]/.test(up)) return BigInt(up.charCodeAt(0) - 48);
    if (/[A-Z]/.test(up)) return BigInt(up.charCodeAt(0) - 55); // A -> 10
    return null;
  };

  const valueToChar = (v) => {
    const n = Number(v);
    if (n >= 0 && n <= 9) return String(n);
    return String.fromCharCode(55 + n); // 10 -> 'A'
  };

  // Convert string in base `fromBase` to BigInt. Returns {ok, value, error}
  function parseToBigInt(str, fromBase) {
    if (!str) return { ok: false, error: "Empty input" };
    let s = String(str).trim();
    // optional leading + or -
    let negative = false;
    if (s.startsWith("+")) s = s.slice(1);
    if (s.startsWith("-")) {
      negative = true;
      s = s.slice(1);
    }
    // remove 0x, 0b, 0o prefixes if present
    if (s.startsWith("0x") || s.startsWith("0X")) s = s.slice(2);
    if (s.startsWith("0b") || s.startsWith("0B")) s = s.slice(2);
    if (s.startsWith("0o") || s.startsWith("0O")) s = s.slice(2);
    if (s.length === 0) return { ok: false, error: "No digits after prefix" };

    try {
      const base = BigInt(fromBase);
      let acc = 0n;
      for (const ch of s) {
        if (ch === "_" || ch === " ") continue; // allow underscores/spaces for readability
        const val = charToValue(ch);
        if (val === null)
          return { ok: false, error: `Invalid character: '${ch}'` };
        if (val >= base)
          return {
            ok: false,
            error: `Digit '${ch}' out of range for base ${fromBase}`,
          };
        acc = acc * base + val;
      }
      if (negative) acc = -acc;
      return { ok: true, value: acc };
    } catch (e) {
      return { ok: false, error: "Parse error" };
    }
  }

  // Convert BigInt to string in given base
  function bigIntToBaseString(bigint, base, groupEvery = 0) {
    if (bigint === 0n) return "0";
    const negative = bigint < 0n;
    let n = negative ? -bigint : bigint;
    const b = BigInt(base);
    let out = "";
    while (n > 0n) {
      const rem = n % b;
      out = valueToChar(rem) + out;
      n = n / b;
    }
    if (groupEvery > 0) {
      // group from right
      out = out.replace(/(.)(?=(.{4})+$)/g, "$1 ");
    }
    return negative ? "-" + out : out;
  }

  // --- DOM & Logic ---
  const inputValue = document.getElementById("inputValue");
  const inputBase = document.getElementById("inputBase");
  const convertBtn = document.getElementById("convertBtn");
  const clearBtn = document.getElementById("clearBtn");
  const swapBtn = document.getElementById("swapBtn");
  const resultsDiv = document.getElementById("results");
  const errorP = document.getElementById("error");
  const liveToggle = document.getElementById("liveToggle");
  const groupToggle = document.getElementById("groupToggle");
  const copyAllBtn = document.getElementById("copyAll");
  const downloadBtn = document.getElementById("downloadBtn");

  const bases = [
    { b: 2, name: "Binary" },
    { b: 8, name: "Octal" },
    { b: 10, name: "Decimal" },
    { b: 16, name: "Hexadecimal" },
  ];

  function renderResults(bigint, grouping) {
    resultsDiv.innerHTML = "";
    for (const { b, name } of bases) {
      const s = bigIntToBaseString(bigint, b, grouping ? 4 : 0);
      const card = document.createElement("button");
      card.type = "button";
      card.className =
        "text-left p-3 rounded-lg border border-slate-100 hover:bg-slate-50 flex items-center justify-between";
      card.innerHTML = `<div><div class="text-xs text-slate-500">${name} (base ${b})</div><div class="font-mono font-semibold text-lg mt-1">${s}</div></div><div class="text-sm text-slate-400">Copy</div>`;
      card.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(s.replace(/ /g, ""));
          card.querySelector("div:last-child").textContent = "Copied!";
          setTimeout(
            () => (card.querySelector("div:last-child").textContent = "Copy"),
            1200
          );
        } catch (e) {
          alert("Clipboard failed. Select and copy manually.");
        }
      });
      resultsDiv.appendChild(card);
    }
  }

  function showError(msg) {
    errorP.textContent = msg;
    errorP.classList.remove("hidden");
  }
  function clearError() {
    errorP.textContent = "";
    errorP.classList.add("hidden");
  }

  function doConvert() {
    clearError();
    const val = inputValue.value.trim();
    const base = Number(inputBase.value);
    const parsed = parseToBigInt(val, base);
    if (!parsed.ok) {
      renderEmpty();
      showError(parsed.error);
      return;
    }
    renderResults(parsed.value, groupToggle.checked);
  }

  function renderEmpty() {
    resultsDiv.innerHTML = `<div class="p-4 text-slate-500">No valid input yet</div>`;
  }

  // Events
  convertBtn.addEventListener("click", doConvert);
  clearBtn.addEventListener("click", () => {
    inputValue.value = "";
    renderEmpty();
    clearError();
  });

  swapBtn.addEventListener("click", () => {
    // If a single result exists, swap input with currently selected (choose Decimal by default)
    const dec = resultsDiv.querySelector(".font-mono");
    if (!dec) return;
    const content = dec.textContent.replace(/\s/g, "");
    inputValue.value = content;
    inputBase.value = "10";
    if (liveToggle.checked) doConvert();
  });

  groupToggle.addEventListener("change", () => {
    if (inputValue.value.trim()) doConvert();
  });

  liveToggle.addEventListener("change", () => {
    if (liveToggle.checked) doConvert();
  });

  inputValue.addEventListener("input", () => {
    if (liveToggle.checked) doConvert();
  });

  copyAllBtn.addEventListener("click", async () => {
    const lines = Array.from(resultsDiv.querySelectorAll(".font-mono")).map(
      (el) => el.textContent.replace(/ /g, "")
    );
    if (lines.length === 0) return;
    const text = bases
      .map((b, i) => `${b.name} (base ${b.b}): ${lines[i]}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      alert("All results copied to clipboard");
    } catch (e) {
      alert("Copy failed");
    }
  });

  downloadBtn.addEventListener("click", () => {
    const linesEls = resultsDiv.querySelectorAll(".font-mono");
    if (linesEls.length === 0) {
      alert("No results to download");
      return;
    }
    const lines = Array.from(linesEls).map(
      (el, i) =>
        `${bases[i].name} (base ${bases[i].b}): ${el.textContent.replace(
          / /g,
          ""
        )}`
    );
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "conversion.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  // Init
  renderEmpty();
}
