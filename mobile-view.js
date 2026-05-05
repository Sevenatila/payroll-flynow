// ===== MOBILE VIEW HANDLER PARA FLYNOW PAYROLL =====

// Utility function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

class MobileViewHandler {
    constructor() {
        this.isMobile = window.innerWidth <= 767;
        this.init();
    }

    init() {
        // Detectar mudança de tamanho de tela
        window.addEventListener('resize', debounce(() => {
            const wasMobile = this.isMobile;
            this.isMobile = window.innerWidth <= 767;

            if (wasMobile !== this.isMobile) {
                this.updateView();
            }
        }, 250));

        // Criar estruturas mobile se necessário
        if (this.isMobile) {
            this.createMobileStructures();
            this.updateView();
        }
    }

    createMobileStructures() {
        // Criar container de cards mobile
        if (!document.getElementById('mobileCards')) {
            const container = document.querySelector('.table-container');
            const mobileCards = document.createElement('div');
            mobileCards.id = 'mobileCards';
            mobileCards.className = 'mobile-cards';
            mobileCards.style.display = 'none';
            container.appendChild(mobileCards);
        }

        // Criar bottom navigation
        if (!document.getElementById('mobileNav')) {
            this.createBottomNavigation();
        }
    }

    createBottomNavigation() {
        const nav = document.createElement('div');
        nav.id = 'mobileNav';
        nav.className = 'mobile-nav';
        nav.innerHTML = `
            <button class="mobile-nav-item active" data-view="dashboard">
                <span class="mobile-nav-item-icon">📊</span>
                <span>Dashboard</span>
            </button>
            <button class="mobile-nav-item" data-view="employees">
                <span class="mobile-nav-item-icon">👥</span>
                <span>Equipe</span>
            </button>
            <button class="mobile-nav-item" data-view="add">
                <span class="mobile-nav-item-icon">➕</span>
                <span>Adicionar</span>
            </button>
            <button class="mobile-nav-item" data-view="reports">
                <span class="mobile-nav-item-icon">📈</span>
                <span>Relatórios</span>
            </button>
            <button class="mobile-nav-item" data-view="settings">
                <span class="mobile-nav-item-icon">⚙️</span>
                <span>Config</span>
            </button>
        `;

        document.body.appendChild(nav);

        // Event listeners para navegação
        nav.querySelectorAll('.mobile-nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                this.handleNavigation(e.currentTarget.dataset.view);

                // Atualizar estado ativo
                nav.querySelectorAll('.mobile-nav-item').forEach(navItem => {
                    navItem.classList.remove('active');
                });
                e.currentTarget.classList.add('active');
            });
        });
    }

    handleNavigation(view) {
        switch(view) {
            case 'dashboard':
                this.showDashboard();
                break;
            case 'employees':
                this.showEmployees();
                break;
            case 'add':
                openAddModal();
                break;
            case 'reports':
                this.showReports();
                break;
            case 'settings':
                this.showSettings();
                break;
        }
    }

    showDashboard() {
        // Mostrar cards de resumo, esconder tabela
        document.querySelector('.summary-cards').style.display = 'grid';
        document.querySelector('.content-section').style.display = 'none';
    }

    showEmployees() {
        // Esconder cards de resumo, mostrar lista de funcionários
        document.querySelector('.summary-cards').style.display = 'none';
        document.querySelector('.content-section').style.display = 'block';
        this.updateView();
    }

    showReports() {
        // Criar view de relatórios mobile
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title">📈 Relatórios</h2>
                </div>
                <div style="padding: 20px;">
                    <div style="display: grid; gap: 12px;">
                        <button class="btn btn-outline" onclick="exportData()">
                            📥 Exportar CSV
                        </button>
                        <button class="btn btn-outline" onclick="openHistoryModal()">
                            📊 Histórico Anual
                        </button>
                        <button class="btn btn-outline" onclick="generatePDFReport()">
                            📄 Gerar PDF
                        </button>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="this.closest('.modal').remove()">
                        Fechar
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    showSettings() {
        // Criar view de configurações mobile
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2 class="modal-title">⚙️ Configurações</h2>
                </div>
                <div style="padding: 20px;">
                    <div style="display: grid; gap: 16px;">
                        <div>
                            <h4>🔄 Sincronização</h4>
                            <p style="font-size: 14px; color: #666;">
                                ${window.payrollDB ? '✅ Conectado ao Supabase' : '❌ Modo Offline'}
                            </p>
                        </div>
                        <div>
                            <h4>💾 Backup</h4>
                            <button class="btn btn-outline" onclick="mobileView.backupData()">
                                Fazer Backup Local
                            </button>
                        </div>
                        <div>
                            <h4>🎨 Tema</h4>
                            <select class="form-select" onchange="mobileView.changeTheme(this.value)">
                                <option value="light">Claro</option>
                                <option value="dark">Escuro</option>
                                <option value="auto">Automático</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" onclick="this.closest('.modal').remove()">
                        Fechar
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    updateView() {
        if (this.isMobile) {
            this.renderMobileCards();
        } else {
            this.renderDesktopTable();
        }
    }

    renderMobileCards() {
        const table = document.querySelector('table');
        const mobileCards = document.getElementById('mobileCards');

        if (!mobileCards) return;

        // Esconder tabela, mostrar cards
        if (table) table.style.display = 'none';
        mobileCards.style.display = 'block';

        // Limpar cards existentes
        mobileCards.innerHTML = '';

        // Pegar dados
        const data = monthlyData[currentMonth];
        if (!data || !data.employees) return;

        // Criar cards para cada funcionário
        data.employees.forEach((emp, index) => {
            const card = this.createEmployeeCard(emp, index);
            mobileCards.appendChild(card);
        });

        // Adicionar card de totais
        const totalsCard = this.createTotalsCard();
        mobileCards.appendChild(totalsCard);
    }

    createEmployeeCard(emp, index) {
        const total = emp.commission + emp.fixed + emp.bonus;
        const isPaid = emp.status === 'paid';

        const card = document.createElement('div');
        card.className = 'employee-card';
        if (isPaid) card.classList.add('paid');

        card.innerHTML = `
            <div class="employee-card-header">
                <div>
                    <div class="employee-card-name">${emp.name}</div>
                    <div class="employee-card-badges">
                        <span class="badge ${getBadgeClass(emp.area)}">${emp.area.toUpperCase()}</span>
                        ${emp.employeeType === 'teste' ?
                            '<span class="test-badge">🧪 TESTE</span>' :
                            '<span class="fixed-badge">🔗 FIXO</span>'}
                        ${isPaid ? '<span class="badge badge-success">✅ PAGO</span>' : ''}
                    </div>
                </div>
                <button class="btn-icon" onclick="mobileView.showCardMenu(${index})">
                    ⋮
                </button>
            </div>

            <div class="employee-card-body">
                <div class="employee-card-row">
                    <span class="employee-card-label">Cargo:</span>
                    <span class="employee-card-value">${emp.role || '-'}</span>
                </div>
                <div class="employee-card-row">
                    <span class="employee-card-label">Início:</span>
                    <span class="employee-card-value">${formatDate(emp.startDate)}</span>
                </div>
                <div class="employee-card-row">
                    <span class="employee-card-label">Fixo:</span>
                    <span class="employee-card-value">${formatMoney(emp.fixed)}</span>
                </div>
                <div class="employee-card-row">
                    <span class="employee-card-label">Comissão:</span>
                    <span class="employee-card-value">${formatMoney(emp.commission)}</span>
                </div>
                <div class="employee-card-row">
                    <span class="employee-card-label">Bônus:</span>
                    <span class="employee-card-value">${formatMoney(emp.bonus)}</span>
                </div>
                <div class="employee-card-row" style="font-size: 16px; font-weight: bold; margin-top: 8px; padding-top: 8px; border-top: 1px solid #e2e8f0;">
                    <span class="employee-card-label">TOTAL:</span>
                    <span class="employee-card-value">${formatMoney(total)}</span>
                </div>
            </div>

            <div class="employee-card-actions">
                ${emp.pix ?
                    `<button class="btn btn-outline" onclick="copyPix('${emp.pix}', '${emp.name}')">
                        📋 PIX
                    </button>` : ''}
                <button class="btn btn-primary" onclick="openEditModal(${index})">
                    ✏️ Editar
                </button>
                ${!isPaid ?
                    `<button class="btn btn-success" onclick="mobileView.quickMarkPaid(${index})">
                        ✅ Pago
                    </button>` : ''}
            </div>
        `;

        return card;
    }

    createTotalsCard() {
        const data = monthlyData[currentMonth];
        const totals = calculateTotals(data.employees);

        const card = document.createElement('div');
        card.className = 'employee-card totals-card';
        card.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
        card.style.color = 'white';

        card.innerHTML = `
            <div class="employee-card-header">
                <div class="employee-card-name" style="color: white;">
                    📊 TOTAIS DO MÊS
                </div>
            </div>
            <div class="employee-card-body">
                <div class="employee-card-row">
                    <span style="color: rgba(255,255,255,0.8);">Total Fixos:</span>
                    <span style="color: white;">${formatMoney(totals.fixed)}</span>
                </div>
                <div class="employee-card-row">
                    <span style="color: rgba(255,255,255,0.8);">Total Comissões:</span>
                    <span style="color: white;">${formatMoney(totals.commission)}</span>
                </div>
                <div class="employee-card-row">
                    <span style="color: rgba(255,255,255,0.8);">Total Bônus:</span>
                    <span style="color: white;">${formatMoney(totals.bonus)}</span>
                </div>
                <div class="employee-card-row" style="font-size: 18px; font-weight: bold; margin-top: 12px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.3);">
                    <span style="color: white;">TOTAL GERAL:</span>
                    <span style="color: white;">${formatMoney(totals.total)}</span>
                </div>
            </div>
        `;

        return card;
    }

    showCardMenu(index) {
        const emp = monthlyData[currentMonth].employees[index];

        const menu = document.createElement('div');
        menu.className = 'action-menu';
        menu.innerHTML = `
            <div class="action-menu-backdrop" onclick="this.parentElement.remove()"></div>
            <div class="action-menu-content">
                <div class="action-menu-header">
                    <h4>${emp.name}</h4>
                </div>
                <button onclick="openDetailsModal(${index}); this.closest('.action-menu').remove()">
                    👁️ Ver Detalhes
                </button>
                <button onclick="openEditModal(${index}); this.closest('.action-menu').remove()">
                    ✏️ Editar
                </button>
                ${emp.status !== 'paid' ?
                    `<button onclick="mobileView.quickMarkPaid(${index}); this.closest('.action-menu').remove()">
                        ✅ Marcar como Pago
                    </button>` :
                    `<button onclick="mobileView.quickMarkPending(${index}); this.closest('.action-menu').remove()">
                        ⏳ Marcar como Pendente
                    </button>`
                }
                <button class="danger" onclick="if(confirm('Remover ${emp.name}?')) { deleteEmployee(${index}); this.closest('.action-menu').remove(); }">
                    🗑️ Remover
                </button>
                <button onclick="this.closest('.action-menu').remove()">
                    Cancelar
                </button>
            </div>
        `;

        document.body.appendChild(menu);
    }

    async quickMarkPaid(index) {
        await updateValue(index, 'status', 'paid');
        await updateValue(index, 'paymentDate', new Date().toISOString().split('T')[0]);
        this.updateView();
        showToast('✅ Marcado como pago!');
    }

    async quickMarkPending(index) {
        await updateValue(index, 'status', 'pending');
        await updateValue(index, 'paymentDate', '');
        this.updateView();
        showToast('⏳ Marcado como pendente!');
    }

    renderDesktopTable() {
        const table = document.querySelector('table');
        const mobileCards = document.getElementById('mobileCards');

        // Mostrar tabela, esconder cards
        if (table) table.style.display = '';
        if (mobileCards) mobileCards.style.display = 'none';
    }

    backupData() {
        const backup = {
            date: new Date().toISOString(),
            data: monthlyData,
            version: '3.0'
        };

        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `flynow_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);

        showToast('💾 Backup criado com sucesso!');
    }

    changeTheme(theme) {
        localStorage.setItem('theme', theme);

        if (theme === 'dark' || (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            document.body.classList.add('dark-theme');
        } else {
            document.body.classList.remove('dark-theme');
        }

        showToast(`🎨 Tema alterado para ${theme}`);
    }
}

// Estilos para mobile view
const mobileStyles = `
<style>
.action-menu {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 9999;
}

.action-menu-backdrop {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.5);
}

.action-menu-content {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    background: white;
    border-radius: 16px 16px 0 0;
    padding: 20px;
    padding-bottom: calc(20px + env(safe-area-inset-bottom));
}

.action-menu-header {
    margin-bottom: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid #e2e8f0;
}

.action-menu-header h4 {
    margin: 0;
    font-size: 18px;
}

.action-menu-content button {
    display: block;
    width: 100%;
    padding: 16px;
    border: none;
    background: none;
    text-align: left;
    font-size: 16px;
    cursor: pointer;
    transition: background 0.2s;
}

.action-menu-content button:hover {
    background: #f7fafc;
}

.action-menu-content button.danger {
    color: #e53e3e;
}

.employee-card.paid {
    opacity: 0.7;
    background: #f0fdf4;
}

.totals-card {
    margin-top: 20px;
}

/* Dark theme support */
.dark-theme {
    background: #1a202c;
    color: #e2e8f0;
}

.dark-theme .employee-card {
    background: #2d3748;
    color: #e2e8f0;
}

.dark-theme .action-menu-content {
    background: #2d3748;
    color: #e2e8f0;
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', mobileStyles);

// Inicializar mobile view
window.mobileView = new MobileViewHandler();

// Atualizar renderTable original para usar mobile view
const originalRenderTable = window.renderTable;
window.renderTable = function(filter) {
    if (window.mobileView && window.mobileView.isMobile) {
        window.mobileView.renderMobileCards();
    } else {
        originalRenderTable(filter);
    }
};

console.log('📱 Mobile view handler carregado!');