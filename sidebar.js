/* ===== SIDEBAR NAVIGATION ===== */

function switchView(viewName) {
    document.querySelectorAll('.sidebar-item').forEach(item => {
        item.classList.remove('active');
    });

    const activeItem = document.querySelector(`.sidebar-item[data-view="${viewName}"]`);
    if (activeItem) {
        activeItem.classList.add('active');
    }

    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });

    const activeView = document.getElementById(`view-${viewName}`);
    if (activeView) {
        activeView.classList.add('active');
    }

    if (window.innerWidth <= 768) {
        closeSidebar();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (typeof onViewActivated === 'function') {
        onViewActivated(viewName);
    }
}

/* ===== MOBILE TOGGLE ===== */

function toggleSidebar() {
    const sidebar = document.getElementById('mainSidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (!sidebar) return;

    sidebar.classList.toggle('open');
    if (overlay) overlay.classList.toggle('active');
}

function closeSidebar() {
    const sidebar = document.getElementById('mainSidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('active');
}

/* ===== INIT ===== */

document.addEventListener('DOMContentLoaded', () => {
    const dashboardItem = document.querySelector('.sidebar-item[data-view="dashboard"]');
    const dashboardView = document.getElementById('view-dashboard');

    if (dashboardItem) dashboardItem.classList.add('active');
    if (dashboardView) dashboardView.classList.add('active');
});
