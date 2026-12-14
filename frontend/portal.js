/* Small browser-only interactions shared by the portal pages. */

document.querySelectorAll("[data-filter-target]").forEach(function (input) {
    const target = document.getElementById(input.dataset.filterTarget);
    const pagePanel = input.closest(".page-panel");
    const emptyState = pagePanel
        ? pagePanel.querySelector("[data-no-results]")
        : null;

    if (!target) {
        console.error("Could not find the list for this search field.");
        return;
    }

    input.addEventListener("input", function () {
        const searchText = input.value.trim().toLowerCase();
        const items = target.querySelectorAll("[data-filter-item]");
        let visibleItems = 0;

        items.forEach(function (item) {
            const matches = item.textContent.toLowerCase().includes(searchText);
            item.hidden = !matches;

            if (matches) {
                visibleItems += 1;
            }
        });

        if (emptyState) {
            emptyState.hidden = visibleItems > 0;
        }
    });
});


