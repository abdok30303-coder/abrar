window.addEventListener("load", function () {
    setTimeout(function () {
        var d = document.createElement("div");
        d.setAttribute("data-latin", "1");
        d.textContent = "64px 1.85";
        var detached = d.textContent;
        var host = document.createElement("div");
        host.appendChild(d);
        var inHost = d.textContent;
        document.body.appendChild(host);
        var inBody = d.textContent;
        setTimeout(function () {
            document.title = "M detached='" + detached + "' host='" + inHost + "' body='" + inBody + "' later='" + d.textContent + "' skip='[" + (d.closest("[data-latin]") ? "found" : "none") + "]'";
        }, 2500);
    }, 5000);
});
