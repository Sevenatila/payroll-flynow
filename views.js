/* ===== LÓGICA DAS NOVAS VIEWS ===== */

/* ===== CONTADOR ANIMADO ===== */

function animateCounter(elementId, targetValue, isMoney) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const duration = 600;
    const steps = 30;
    const interval = duration / steps;
    let current = 0;
    let step = 0;

    const timer = setInterval(() => {
        step++;
        current = targetValue * (step / steps);
        if (isMoney && typeof formatMoney === 'function') {
            el.textContent = formatMoney(current);
        } else {
            el.textContent = Math.round(current).toString();
        }
        if (step >= steps) {
            clearInterval(timer);
            if (isMoney && typeof formatMoney === 'function') {
                el.textContent = formatMoney(targetValue);
            } else {
                el.textContent = targetValue.toString();
            }
        }
    }, interval);
}

function animateDashboardCards() {
    const data = monthlyData[currentMonth];
    if (!data || !data.employees) return;

    const emps = data.employees;

    const paid   = emps.filter(e => e.status === 'paid');
    const pending = emps.filter(e => e.status !== 'paid');

    const totalVal   = emps.reduce((s, e) => s + (e.commission||0) + (typeof getProportionalValue==='function' ? getProportionalValue(e.fixed,e.startDate) : (e.fixed||0)) + (typeof getProportionalValue==='function' ? getProportionalValue(e.bonus,e.startDate) : (e.bonus||0)), 0);
    const paidVal    = paid.reduce((s, e)  => s + (e.commission||0) + (typeof getProportionalValue==='function' ? getProportionalValue(e.fixed,e.startDate) : (e.fixed||0)) + (typeof getProportionalValue==='function' ? getProportionalValue(e.bonus,e.startDate) : (e.bonus||0)), 0);
    const pendingVal = pending.reduce((s,e) => s + (e.commission||0) + (typeof getProportionalValue==='function' ? getProportionalValue(e.fixed,e.startDate) : (e.fixed||0)) + (typeof getProportionalValue==='function' ? getProportionalValue(e.bonus,e.startDate) : (e.bonus||0)), 0);
    const avgCost    = emps.length > 0 ? totalVal / emps.length : 0;
    const newEmps    = emps.filter(e => typeof isNewEmployee==='function' && isNewEmployee(e.startDate)).length;

    animateCounter('grandTotal',      totalVal,   true);
    animateCounter('totalPaid',       paidVal,    true);
    animateCounter('totalPending',    pendingVal, true);
    animateCounter('avgCost',         avgCost,    true);
    animateCounter('newEmployees',    newEmps,    false);
}

/* ===== GRÁFICO DE EVOLUÇÃO ===== */

let evolutionChartInstance = null;

function renderEvolutionChart() {
    const canvas = document.getElementById('evolutionChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const MONTHS_SHORT = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

    const now = new Date();
    const labels = [];
    const values = [];

    for (let i = 5; i >= 0; i--) {
        let m = now.getMonth() - i;
        let y = now.getFullYear();
        while (m < 0) { m += 12; y--; }
        const key = `${y}-${String(m + 1).padStart(2, '0')}`;
        const data = monthlyData[key];

        labels.push(`${MONTHS_SHORT[m]} ${y}`);

        if (data && data.employees && data.employees.length > 0) {
            const total = data.employees.reduce((s, e) => {
                const propFixed = typeof getProportionalValue === 'function' ? getProportionalValue(e.fixed, e.startDate) : (e.fixed || 0);
                const propBonus = typeof getProportionalValue === 'function' ? getProportionalValue(e.bonus, e.startDate) : (e.bonus || 0);
                return s + (e.commission || 0) + propFixed + propBonus;
            }, 0);
            values.push(Math.round(total));
        } else {
            values.push(0);
        }
    }

    if (evolutionChartInstance) {
        evolutionChartInstance.destroy();
        evolutionChartInstance = null;
    }

    evolutionChartInstance = new Chart(canvas, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Total da Folha',
                data: values,
                backgroundColor: values.map((_, i) => i === 5 ? 'rgba(0, 212, 170, 0.8)' : 'rgba(0, 212, 170, 0.25)'),
                borderColor: 'rgba(0, 212, 170, 0.6)',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => {
                            const val = ctx.parsed.y;
                            return typeof formatMoney === 'function' ? formatMoney(val) : `R$ ${val}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.04)' },
                    ticks: { color: '#718096', font: { size: 11 } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.04)' },
                    ticks: {
                        color: '#718096',
                        font: { size: 11 },
                        callback: (val) => typeof formatMoney === 'function' ? formatMoney(val) : val
                    }
                }
            }
        }
    });
}

/* ===== VIEW: DASHBOARD — Métricas reais ===== */

function renderDashboardMetrics() {
    const data = monthlyData[currentMonth];

    const progressLabel = document.getElementById('progressLabel');
    const progressPct = document.getElementById('progressPct');
    const progressBarFill = document.getElementById('progressBarFill');
    const proximosList = document.getElementById('proximosList');
    const atrasadosList = document.getElementById('atrasadosList');
    const proximosBadge = document.getElementById('proximosBadge');
    const atrasadosBadge = document.getElementById('atrasadosBadge');
    const areaBreakdown = document.getElementById('areaBreakdown');

    if (!data || !data.employees || data.employees.length === 0) {
        if (progressLabel) progressLabel.textContent = 'Sem dados para o mês selecionado';
        if (progressPct) progressPct.textContent = '—';
        if (progressBarFill) progressBarFill.style.width = '0%';
        if (proximosList) proximosList.innerHTML = '<div class="dash-empty">Sem dados</div>';
        if (atrasadosList) atrasadosList.innerHTML = '<div class="dash-empty">Sem dados</div>';
        if (areaBreakdown) areaBreakdown.innerHTML = '<div class="dash-empty">Sem dados</div>';
        return;
    }

    const emps = data.employees;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const em7dias = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000);

    // ── Progresso ──
    const totalEmps = emps.length;
    const pagos = emps.filter(e => e.status === 'paid').length;
    const pct = totalEmps > 0 ? Math.round((pagos / totalEmps) * 100) : 0;

    if (progressLabel) progressLabel.textContent = `${pagos} de ${totalEmps} colaboradores pagos`;
    if (progressPct) progressPct.textContent = `${pct}%`;
    if (progressBarFill) {
        progressBarFill.style.width = `${pct}%`;
        progressBarFill.className = 'progress-bar-fill' + (pct === 100 ? ' complete' : pct >= 50 ? '' : ' low');
    }

    // ── Próximos 7 dias ──
    const proximos = emps
        .filter(e => {
            if (!e.paymentDate || e.status === 'paid') return false;
            const d = new Date(e.paymentDate + 'T00:00:00');
            return d >= hoje && d <= em7dias;
        })
        .sort((a, b) => new Date(a.paymentDate) - new Date(b.paymentDate));

    if (proximosBadge) proximosBadge.textContent = proximos.length;

    if (proximosList) {
        if (proximos.length === 0) {
            proximosList.innerHTML = '<div class="dash-empty">Nenhum pagamento nos próximos 7 dias</div>';
        } else {
            proximosList.innerHTML = proximos.map(e => {
                const propFixed = typeof getProportionalValue === 'function' ? getProportionalValue(e.fixed, e.startDate) : (e.fixed || 0);
                const propBonus = typeof getProportionalValue === 'function' ? getProportionalValue(e.bonus, e.startDate) : (e.bonus || 0);
                const total = (e.commission || 0) + propFixed + propBonus;
                const dataFmt = new Date(e.paymentDate + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
                return `
                    <div class="dash-list-item">
                        <div class="dash-list-info">
                            <span class="dash-list-name">${e.name}</span>
                            <span class="dash-list-sub">${(e.area || '').toUpperCase()} · vence ${dataFmt}</span>
                        </div>
                        <span class="dash-list-value">${typeof formatMoney === 'function' ? formatMoney(total) : total}</span>
                    </div>
                `;
            }).join('');
        }
    }

    // ── Em atraso ──
    const atrasados = emps
        .filter(e => {
            if (!e.paymentDate || e.status === 'paid') return false;
            const d = new Date(e.paymentDate + 'T00:00:00');
            return d < hoje;
        })
        .sort((a, b) => new Date(a.paymentDate) - new Date(b.paymentDate));

    if (atrasadosBadge) {
        atrasadosBadge.textContent = atrasados.length;
        atrasadosBadge.className = 'dash-panel-badge' + (atrasados.length > 0 ? ' danger' : '');
    }

    if (atrasadosList) {
        if (atrasados.length === 0) {
            atrasadosList.innerHTML = '<div class="dash-empty">Nenhum pagamento em atraso</div>';
        } else {
            atrasadosList.innerHTML = atrasados.map(e => {
                const propFixed = typeof getProportionalValue === 'function' ? getProportionalValue(e.fixed, e.startDate) : (e.fixed || 0);
                const propBonus = typeof getProportionalValue === 'function' ? getProportionalValue(e.bonus, e.startDate) : (e.bonus || 0);
                const total = (e.commission || 0) + propFixed + propBonus;
                const dataFmt = new Date(e.paymentDate + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
                const diasAtraso = Math.floor((hoje - new Date(e.paymentDate + 'T00:00:00')) / (1000 * 60 * 60 * 24));
                return `
                    <div class="dash-list-item">
                        <div class="dash-list-info">
                            <span class="dash-list-name">${e.name}</span>
                            <span class="dash-list-sub danger">${(e.area || '').toUpperCase()} · venceu ${dataFmt} (${diasAtraso}d atrás)</span>
                        </div>
                        <span class="dash-list-value danger">${typeof formatMoney === 'function' ? formatMoney(total) : total}</span>
                    </div>
                `;
            }).join('');
        }
    }

    // ── Por área ──
    const areas = {};
    emps.forEach(e => {
        const area = (e.area || 'outros').toLowerCase();
        if (!areas[area]) areas[area] = { count: 0, total: 0, pagos: 0, comissao: 0, fixo: 0 };
        const propFixed = typeof getProportionalValue === 'function' ? getProportionalValue(e.fixed, e.startDate) : (e.fixed || 0);
        const propBonus = typeof getProportionalValue === 'function' ? getProportionalValue(e.bonus, e.startDate) : (e.bonus || 0);
        areas[area].count++;
        areas[area].total += (e.commission || 0) + propFixed + propBonus;
        areas[area].comissao += (e.commission || 0);
        areas[area].fixo += propFixed;
        if (e.status === 'paid') areas[area].pagos++;
    });

    if (areaBreakdown) {
        const rows = Object.entries(areas)
            .sort((a, b) => b[1].total - a[1].total)
            .map(([area, d]) => {
                const pctPago = d.count > 0 ? Math.round((d.pagos / d.count) * 100) : 0;
                return `
                    <div class="area-row">
                        <span class="area-name">${area.toUpperCase()}</span>
                        <span class="area-count">${d.count} colab.</span>
                        <span class="area-total">${typeof formatMoney === 'function' ? formatMoney(d.total) : d.total}</span>
                        <div class="area-progress-wrap">
                            <div class="area-progress-bar" style="width: ${pctPago}%"></div>
                            <span class="area-progress-label">${pctPago}% pago</span>
                        </div>
                    </div>
                `;
            }).join('');
        areaBreakdown.innerHTML = rows || '<div class="dash-empty">Sem dados</div>';
    }
}

/* ===== VIEW: REGRAS — Persistência via Supabase ===== */

let rulesCache = [];

async function loadRules() {
    if (!window.supabaseClient) return;

    const { data, error } = await window.supabaseClient
        .from('commission_rules')
        .select('*')
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Erro ao carregar regras:', error);
        rulesCache = [];
        return;
    }

    rulesCache = data || [];
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function renderRulesGrid() {
    const grid = document.getElementById('rulesGrid');
    if (!grid) return;

    grid.innerHTML = `
        <div class="empty-state">
            <div class="empty-state-icon">⏳</div>
            <div class="empty-state-text">Carregando regras...</div>
        </div>
    `;

    await loadRules();

    if (rulesCache.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📋</div>
                <div class="empty-state-text">Nenhuma regra cadastrada. Clique em "Nova Regra" para começar.</div>
            </div>
        `;
        return;
    }

    grid.innerHTML = rulesCache.map(rule => `
        <div class="rule-card" data-rule-id="${rule.id}">
            <div class="rule-card-header">
                <h3 class="rule-card-title">${escapeHtml(rule.icon || '')} ${escapeHtml(rule.name)}</h3>
                <div class="rule-card-actions">
                    <button class="btn-icon btn-edit" onclick="openRuleModal('${rule.id}')" title="Editar">✏️</button>
                    <button class="btn-icon btn-delete" onclick="deleteRule('${rule.id}')" title="Excluir">🗑️</button>
                </div>
            </div>
            <div class="rule-card-id">ID: ${escapeHtml(rule.code)}</div>
            <div class="rule-card-formula-label">Fórmula</div>
            <div class="rule-card-formula">${escapeHtml(rule.formula)}</div>
        </div>
    `).join('');
}

function openRuleModal(ruleId) {
    const modal = document.getElementById('ruleModal');
    const titleEl = document.getElementById('ruleModalTitle');
    const editIdInput = document.getElementById('ruleEditId');
    const iconInput = document.getElementById('ruleIcon');
    const codeInput = document.getElementById('ruleCode');
    const nameInput = document.getElementById('ruleName');
    const formulaInput = document.getElementById('ruleFormula');

    if (!modal) return;

    if (ruleId) {
        const rule = rulesCache.find(r => r.id === ruleId);
        if (!rule) {
            if (typeof showToast === 'function') showToast('❌ Regra não encontrada');
            return;
        }
        titleEl.textContent = '✏️ Editar Regra';
        editIdInput.value = rule.id;
        iconInput.value = rule.icon || '';
        codeInput.value = rule.code || '';
        codeInput.disabled = true;
        nameInput.value = rule.name || '';
        formulaInput.value = rule.formula || '';
    } else {
        titleEl.textContent = '➕ Nova Regra';
        editIdInput.value = '';
        iconInput.value = '';
        codeInput.value = '';
        codeInput.disabled = false;
        nameInput.value = '';
        formulaInput.value = '';
    }

    modal.classList.add('active');
}

function closeRuleModal() {
    const modal = document.getElementById('ruleModal');
    if (modal) modal.classList.remove('active');
}

async function saveRule(event) {
    if (event) event.preventDefault();

    const editId = document.getElementById('ruleEditId').value;
    const icon = document.getElementById('ruleIcon').value.trim();
    const code = document.getElementById('ruleCode').value.trim().toLowerCase();
    const name = document.getElementById('ruleName').value.trim();
    const formula = document.getElementById('ruleFormula').value.trim();

    if (!code || !name || !formula) {
        if (typeof showToast === 'function') showToast('⚠️ Preencha código, nome e fórmula');
        return;
    }

    if (!/^[a-z0-9_]+$/.test(code)) {
        if (typeof showToast === 'function') showToast('⚠️ Código deve ter apenas letras minúsculas, números e underline');
        return;
    }

    if (!window.supabaseClient) {
        if (typeof showToast === 'function') showToast('❌ Sem conexão com o banco');
        return;
    }

    if (editId) {
        const { error } = await window.supabaseClient
            .from('commission_rules')
            .update({ icon, name, formula, updated_at: new Date().toISOString() })
            .eq('id', editId);

        if (error) {
            if (typeof showToast === 'function') showToast('❌ ' + error.message);
            return;
        }

        if (typeof showToast === 'function') showToast('✅ Regra atualizada');
    } else {
        const { error } = await window.supabaseClient
            .from('commission_rules')
            .insert([{ code, icon, name, formula }]);

        if (error) {
            if (typeof showToast === 'function') showToast('❌ ' + error.message);
            return;
        }

        if (typeof showToast === 'function') showToast('✅ Regra criada');
    }

    closeRuleModal();
    await renderRulesGrid();
}

async function deleteRule(ruleId) {
    const rule = rulesCache.find(r => r.id === ruleId);
    if (!rule) return;

    if (!confirm(`Excluir a regra "${rule.name}"? Essa ação não pode ser desfeita.`)) return;

    if (!window.supabaseClient) {
        if (typeof showToast === 'function') showToast('❌ Sem conexão com o banco');
        return;
    }

    const { error } = await window.supabaseClient
        .from('commission_rules')
        .delete()
        .eq('id', ruleId);

    if (error) {
        if (typeof showToast === 'function') showToast('❌ ' + error.message);
        return;
    }

    if (typeof showToast === 'function') showToast('✅ Regra excluída');
    await renderRulesGrid();
}

function addNewRule() {
    openRuleModal(null);
}

/* ===== VIEW: HISTÓRICO ===== */

const MONTH_NAMES_PT = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

let historyCurrentYear = new Date().getFullYear();
let historyLoading = false;

function mapPayrollRowToEmployee(row) {
    return {
        id: row.employee_id,
        name: row.employee_name,
        area: row.employee_area,
        role: row.employee_role,
        fixed: row.fixed_salary || 0,
        commission: row.commission || 0,
        bonus: row.bonus || 0,
        pix: row.employee_pix || '',
        status: row.status || 'pending',
        paymentDate: row.payment_date || '',
        startDate: row.employee_start_date || '',
        employeeType: row.employee_type || 'fixo',
        testEndDate: row.test_end_date || '',
        commissionRule: row.commission_rule_code || ''
    };
}

async function loadHistoryYear(year) {
    if (historyLoading) return;
    historyLoading = true;

    const list = document.getElementById('historyList');
    if (list) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">⏳</div>
                <div class="empty-state-text">Carregando dados de ${year}...</div>
            </div>
        `;
    }

    const months = [];
    for (let m = 1; m <= 12; m++) {
        months.push(`${year}-${String(m).padStart(2, '0')}`);
    }

    if (typeof payrollDB !== 'undefined' && payrollDB && typeof payrollDB.getMonthlyPayroll === 'function') {
        await Promise.all(months.map(async (month) => {
            if (monthlyData[month] && monthlyData[month].employees && monthlyData[month].employees.length > 0) {
                return;
            }
            try {
                const rows = await payrollDB.getMonthlyPayroll(month);
                if (rows && rows.length > 0) {
                    monthlyData[month] = {
                        employees: rows.map(mapPayrollRowToEmployee),
                        budget: 250000,
                        revenue: 0
                    };
                }
            } catch (err) {
                console.warn(`Não foi possível carregar ${month}:`, err);
            }
        }));
    }

    historyLoading = false;
    renderHistory(year);
}

function renderHistory(year) {
    const list = document.getElementById('historyList');
    const yearLabel = document.getElementById('historyYearLabel');
    if (!list) return;

    if (yearLabel) yearLabel.textContent = year;

    const cards = [];
    for (let m = 12; m >= 1; m--) {
        const monthKey = `${year}-${String(m).padStart(2, '0')}`;
        const data = monthlyData[monthKey];
        const monthName = MONTH_NAMES_PT[m - 1];

        if (!data || !data.employees || data.employees.length === 0) {
            cards.push(`
                <div class="history-card" data-month="${monthKey}">
                    <div class="history-card-header">
                        <div>
                            <div class="history-card-month">${monthName} ${year}</div>
                            <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 4px;">📭 Sem registros</div>
                        </div>
                        <span class="history-status open">Sem dados</span>
                    </div>
                </div>
            `);
            continue;
        }

        const totals = (typeof calculateTotalsForMonth === 'function')
            ? calculateTotalsForMonth(monthKey)
            : { total: 0 };

        const totalEmployees = data.employees.length;
        const paidEmployees = data.employees.filter(e => e.status === 'paid').length;
        const isClosed = paidEmployees === totalEmployees && totalEmployees > 0;
        const statusClass = isClosed ? 'closed' : 'open';
        const statusLabel = isClosed ? '🟢 Fechado' : '🟡 Em aberto';

        const detailsRows = data.employees.map(emp => `
            <tr>
                <td>${emp.name}</td>
                <td><span class="badge ${typeof getBadgeClass === 'function' ? getBadgeClass(emp.area) : ''}">${(emp.area || '').toUpperCase()}</span></td>
                <td>${typeof formatMoney === 'function' ? formatMoney(emp.fixed || 0) : (emp.fixed || 0)}</td>
                <td>${typeof formatMoney === 'function' ? formatMoney(emp.commission || 0) : (emp.commission || 0)}</td>
                <td>${typeof formatMoney === 'function' ? formatMoney(emp.bonus || 0) : (emp.bonus || 0)}</td>
                <td><strong>${typeof formatMoney === 'function' ? formatMoney((emp.fixed || 0) + (emp.commission || 0) + (emp.bonus || 0)) : ''}</strong></td>
                <td><span class="status-pill status-${emp.status || 'pending'}">${emp.status === 'paid' ? 'Pago' : emp.status === 'scheduled' ? 'Agendado' : 'Pendente'}</span></td>
            </tr>
        `).join('');

        cards.push(`
            <div class="history-card" data-month="${monthKey}">
                <div class="history-card-header">
                    <div>
                        <div class="history-card-month">${monthName} ${year}</div>
                        <div class="history-card-stats" style="margin-top: 6px;">
                            <span>Total pago: <span class="history-stat-value">${typeof formatMoney === 'function' ? formatMoney(totals.total) : totals.total}</span></span>
                            <span>Pagos: <span class="history-stat-value">${paidEmployees}/${totalEmployees}</span></span>
                        </div>
                    </div>
                    <span class="history-status ${statusClass}">${statusLabel}</span>
                    <div class="history-card-actions">
                        <button class="btn btn-outline" onclick="toggleHistoryDetails('${monthKey}')">Ver Detalhes</button>
                        <button class="btn btn-secondary" onclick="exportMonthFromHistory('${monthKey}')">📥 XLSX</button>
                    </div>
                </div>
                <div class="history-card-details">
                    <table class="history-mini-table">
                        <thead>
                            <tr>
                                <th>Nome</th>
                                <th>Área</th>
                                <th>Fixo</th>
                                <th>Comissão</th>
                                <th>Bônus</th>
                                <th>Total</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>${detailsRows}</tbody>
                    </table>
                </div>
            </div>
        `);
    }

    list.innerHTML = cards.join('');
}

function toggleHistoryDetails(monthKey) {
    const card = document.querySelector(`.history-card[data-month="${monthKey}"]`);
    if (card) card.classList.toggle('expanded');
}

function changeHistoryYear(delta) {
    historyCurrentYear += delta;
    loadHistoryYear(historyCurrentYear);
}

function reloadHistory() {
    loadHistoryYear(historyCurrentYear);
}

function exportMonthFromHistory(monthKey) {
    if (typeof exportMonthData === 'function') {
        exportMonthData(monthKey);
    } else if (typeof showToast === 'function') {
        showToast('🚧 Exportação por mês ainda em desenvolvimento');
    }
}

/* ===== VIEW: COLABORADORES — Busca em tempo real ===== */

document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('employeeSearchInput');
    if (searchInput) {
        const debouncedSearch = (typeof debounce === 'function')
            ? debounce((e) => searchEmployees(e.target.value), 300)
            : (e) => searchEmployees(e.target.value);

        searchInput.addEventListener('input', debouncedSearch);
    }
});

/* ===== VIEW: EXPORTAR ===== */

function initExportView() {
    const select = document.getElementById('exportMonthSelect');
    if (!select) return;

    const now = new Date();
    const currentYear = now.getFullYear();
    const options = [];

    for (let y = currentYear; y >= currentYear - 1; y--) {
        for (let m = 12; m >= 1; m--) {
            const monthKey = `${y}-${String(m).padStart(2, '0')}`;
            const label = `${MONTH_NAMES_PT[m - 1]} ${y}`;
            const selected = (typeof currentMonth !== 'undefined' && monthKey === currentMonth) ? 'selected' : '';
            options.push(`<option value="${monthKey}" ${selected}>${label}</option>`);
        }
    }

    select.innerHTML = options.join('');
}

function getExportEmployees(monthKey, opts) {
    const data = monthlyData[monthKey];
    if (!data || !data.employees) return [];

    let list = data.employees;

    if (opts.onlyPaid && !opts.onlyPending) {
        list = list.filter(e => e.status === 'paid');
    } else if (opts.onlyPending && !opts.onlyPaid) {
        list = list.filter(e => e.status !== 'paid');
    }

    return list;
}

function buildEmployeesSheet(employees, opts) {
    const headers = ['Nome', 'Área', 'Cargo', 'Dias Trabalhados'];

    if (opts.includeCommission) {
        headers.push('Comissão', 'Fixo', 'Bônus', 'Total');
    } else {
        headers.push('Total');
    }

    if (opts.includePix) {
        headers.push('PIX');
    }

    headers.push('Status', 'Data Pagamento');

    const rows = employees.map(emp => {
        const days = (typeof getDaysWorked === 'function') ? getDaysWorked(emp.startDate) : '';
        const propFixed = (typeof getProportionalValue === 'function') ? getProportionalValue(emp.fixed, emp.startDate) : (emp.fixed || 0);
        const propBonus = (typeof getProportionalValue === 'function') ? getProportionalValue(emp.bonus, emp.startDate) : (emp.bonus || 0);
        const total = (emp.commission || 0) + propFixed + propBonus;

        const row = [
            emp.name || '',
            (emp.area || '').toUpperCase(),
            emp.role || '',
            days
        ];

        if (opts.includeCommission) {
            row.push(emp.commission || 0, propFixed, propBonus, total);
        } else {
            row.push(total);
        }

        if (opts.includePix) {
            row.push(emp.pix || '');
        }

        const statusLabel = emp.status === 'paid' ? 'Pago' : emp.status === 'scheduled' ? 'Agendado' : 'Pendente';
        row.push(statusLabel, emp.paymentDate || '');

        return row;
    });

    return [headers, ...rows];
}

function buildSummarySheet(employees) {
    const byArea = {};
    employees.forEach(emp => {
        const area = (emp.area || 'sem área').toUpperCase();
        if (!byArea[area]) {
            byArea[area] = { count: 0, fixed: 0, commission: 0, bonus: 0, total: 0 };
        }
        const propFixed = (typeof getProportionalValue === 'function') ? getProportionalValue(emp.fixed, emp.startDate) : (emp.fixed || 0);
        const propBonus = (typeof getProportionalValue === 'function') ? getProportionalValue(emp.bonus, emp.startDate) : (emp.bonus || 0);

        byArea[area].count += 1;
        byArea[area].fixed += propFixed;
        byArea[area].commission += (emp.commission || 0);
        byArea[area].bonus += propBonus;
        byArea[area].total += (emp.commission || 0) + propFixed + propBonus;
    });

    const headers = ['Área', 'Colaboradores', 'Comissão', 'Fixo', 'Bônus', 'Total'];
    const rows = Object.entries(byArea).map(([area, t]) => [
        area, t.count, t.commission, t.fixed, t.bonus, t.total
    ]);

    const grand = Object.values(byArea).reduce((acc, t) => ({
        count: acc.count + t.count,
        commission: acc.commission + t.commission,
        fixed: acc.fixed + t.fixed,
        bonus: acc.bonus + t.bonus,
        total: acc.total + t.total
    }), { count: 0, commission: 0, fixed: 0, bonus: 0, total: 0 });

    rows.push(['TOTAL GERAL', grand.count, grand.commission, grand.fixed, grand.bonus, grand.total]);

    return [headers, ...rows];
}

function exportMonthData(monthKey, customOpts) {
    if (typeof XLSX === 'undefined') {
        if (typeof showToast === 'function') showToast('❌ Biblioteca XLSX não carregada');
        return;
    }

    const opts = customOpts || {
        onlyPaid: false,
        onlyPending: false,
        includeCommission: true,
        includePix: true
    };

    const employees = getExportEmployees(monthKey, opts);

    if (employees.length === 0) {
        if (typeof showToast === 'function') showToast('📭 Nenhum colaborador encontrado para o filtro selecionado');
        return;
    }

    const wb = XLSX.utils.book_new();

    const employeesSheet = XLSX.utils.aoa_to_sheet(buildEmployeesSheet(employees, opts));
    XLSX.utils.book_append_sheet(wb, employeesSheet, 'Colaboradores');

    const summarySheet = XLSX.utils.aoa_to_sheet(buildSummarySheet(employees));
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Resumo');

    const [year, month] = monthKey.split('-');
    const monthName = MONTH_NAMES_PT[parseInt(month, 10) - 1];
    const filename = `FlyNow_Payroll_${monthName}_${year}.xlsx`;

    XLSX.writeFile(wb, filename);

    if (typeof showToast === 'function') showToast(`📥 ${filename} exportado!`);
}

function exportSelectedMonth() {
    const select = document.getElementById('exportMonthSelect');
    if (!select) return;

    const monthKey = select.value;

    const onlyPaid = document.getElementById('exportFilterPaid')?.checked || false;
    const onlyPending = document.getElementById('exportFilterPending')?.checked || false;
    const includeCommission = document.getElementById('exportIncludeCommission')?.checked || false;
    const includePix = document.getElementById('exportIncludePix')?.checked || false;

    if (monthlyData[monthKey] && monthlyData[monthKey].employees && monthlyData[monthKey].employees.length > 0) {
        exportMonthData(monthKey, { onlyPaid, onlyPending, includeCommission, includePix });
        return;
    }

    if (typeof payrollDB !== 'undefined' && payrollDB && typeof payrollDB.getMonthlyPayroll === 'function') {
        if (typeof showToast === 'function') showToast('⏳ Buscando dados do Supabase...');
        payrollDB.getMonthlyPayroll(monthKey).then(rows => {
            if (rows && rows.length > 0) {
                monthlyData[monthKey] = {
                    employees: rows.map(mapPayrollRowToEmployee),
                    budget: 250000,
                    revenue: 0
                };
                exportMonthData(monthKey, { onlyPaid, onlyPending, includeCommission, includePix });
            } else {
                if (typeof showToast === 'function') showToast(`📭 Nenhum dado encontrado para ${monthKey}`);
            }
        }).catch(err => {
            console.error(err);
            if (typeof showToast === 'function') showToast('❌ Erro ao buscar dados');
        });
    } else {
        if (typeof showToast === 'function') showToast('❌ Sem conexão com banco');
    }
}

/* ===== HOOK DE ATIVAÇÃO DE VIEW ===== */

function onViewActivated(viewName) {
    if (viewName === 'dashboard') {
        renderDashboardMetrics();
        animateDashboardCards();
        renderEvolutionChart();
    }
    if (viewName === 'regras') {
        renderRulesGrid();
    }
    if (viewName === 'historico') {
        loadHistoryYear(historyCurrentYear);
    }
    if (viewName === 'exportar') {
        if (typeof initExportView === 'function') initExportView();
    }
    if (viewName === 'admin') {
        if (typeof loadAdminUsers === 'function') loadAdminUsers();
        if (typeof loadEmployeesForAdminSelect === 'function') loadEmployeesForAdminSelect();
    }
    if (viewName === 'configuracoes') {
        if (typeof updateAccountInfo === 'function') updateAccountInfo();
    }
}
