/* ───────── toast / copy ───────── */
let tt;function toast(m){const e=$("#toast");e.textContent=m;e.classList.add("show");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("show"),2800)}
async function copyText(v){try{await navigator.clipboard.writeText(v);toast(t("copied"));return true}catch(e){return false}}

