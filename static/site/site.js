(function () {
  var body = document.body;
  if (document.querySelector(".frame-m")) body.classList.add("has-mobile");

  function fit() {
    var w = document.documentElement.clientWidth;
    document.querySelectorAll(".fpage").forEach(function (page) {
      var design = page.classList.contains("fpage-m") ? 390 : 1440;
      var holder = page.parentElement;
      if (holder.offsetParent === null) return;
      var scale = w / design;
      page.style.zoom = scale === 1 ? "" : String(scale);
      page.style.minHeight = Math.ceil(window.innerHeight / scale) + "px";
    });
  }

  fit();
  window.addEventListener("resize", fit);
})();

window.joyToast = function (text, kind) {
  var box = document.createElement("div");
  box.textContent = text;
  box.className = "joy-toast" + (kind === "error" ? " joy-toast-error" : "");
  document.body.appendChild(box);
  requestAnimationFrame(function () { box.classList.add("show"); });
  setTimeout(function () {
    box.classList.remove("show");
    setTimeout(function () { box.remove(); }, 300);
  }, 4200);
};

