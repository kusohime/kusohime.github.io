// The complete link carries the key in its fragment. Never send or persist it.
function bytes(base64) {
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

async function readEdition(fragment) {
  const raw = bytes(fragment.replace(/-/g, "+").replace(/_/g, "/"));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const response = await fetch("./edition.bin");
  if (!response.ok) throw new Error("Edition unavailable");
  // The first 12 bytes are the IV. The authentication tag follows the ciphertext.
  const data = new Uint8Array(await response.arrayBuffer());
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: data.subarray(0, 12) }, key, data.subarray(12)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

function showEdition({ title, composer, credit, songs }) {
  const main = document.querySelector("main");
  const select = main.querySelector("select");
  main.querySelector("h1").textContent = title;
  document.getElementById("composer").textContent = composer;
  document.getElementById("credit").textContent = credit;

  const sections = songs.map(({ heading, url, lines }, index) => {
    const section = document.createElement("section");
    const h2 = document.createElement("h2");
    h2.lang = "fr";
    const source = document.createElement("a");
    source.textContent = heading;
    source.href = url;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    h2.append(source);
    section.append(h2);
    select.add(new Option(heading, String(index)));
    for (const [fr, en] of lines) {
      const pair = document.createElement("p");
      const original = document.createElement("span");
      original.lang = "fr";
      original.textContent = fr;
      const translation = document.createElement("span");
      translation.textContent = en;
      pair.append(original, translation);
      section.append(pair);
    }
    main.append(section);
    return section;
  });
  // Jump without replacing the fragment used to open this page.
  select.addEventListener("change", () => {
    sections[select.selectedIndex].scrollIntoView();
    select.blur();
  });
  document.addEventListener("scroll", () => {
    if (document.activeElement === select) return;
    const top = main.querySelector("nav").getBoundingClientRect().bottom + 40;
    select.selectedIndex = Math.max(0, sections.findLastIndex(s => s.getBoundingClientRect().top <= top));
  }, { passive: true });
  document.title = title + " · " + composer;
  document.getElementById("notice").hidden = true;
  main.hidden = false;
}

window.addEventListener("hashchange", () => location.reload());
const fragment = location.hash.slice(1);
if (/^[A-Za-z0-9_-]{43}$/.test(fragment)) {
  const notice = document.getElementById("notice");
  notice.textContent = "Opening…";
  readEdition(fragment).then(showEdition).catch(() => {
    notice.textContent = "Could not open this edition. Check the full private link and reload the page.";
  });
}
