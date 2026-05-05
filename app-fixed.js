// ===== FLYNOW PAYROLL - APP.JS CORRIGIDO =====
// Sistema unificado: Supabase como única fonte de verdade

// ===== VARIÁVEIS GLOBAIS =====
let monthlyData = {}; // Cache local apenas para exibição
let currentMonth = new Date().toISOString().slice(0, 7);
let editingIndex = -1;
let currentFilter = 'all';
let isLoading = false; // Flag para evitar múltiplas operações

// ===== SELETOR DE MÊS DINÂMICO =====
function initMonthSelector() {
    const select = document.getElementById('monthSelect');
    if (!select) return;

    const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                    'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

    const START_YEAR = 2024;
    const END_YEAR = new Date().getFullYear() + 4;
    const options = [];

    for (let y = END_YEAR; y >= START_YEAR; y--) {
        for (let m = 12; m >= 1; m--) {
            const key = `${y}-${String(m).padStart(2, '0')}`;
            options.push(`<option value="${key}">${MONTHS[m - 1]} ${y}</option>`);
        }
    }

    select.innerHTML = options.join('');
    select.value = currentMonth;
}

// ===== INICIALIZAÇÃO PRINCIPAL (ÚNICA) =====
async function initializeApp() {
    // Evitar múltiplas inicializações
    if (window.appInitialized) {
        console.log('⚠️ App já foi inicializado, ignorando...');
        return;
    }

    console.log('🚀 Iniciando FlyNow Payroll (Versão Corrigida)...');
    window.appInitialized = true;

    // Inicializar seletor de mês com o mês atual
    initMonthSelector();

    // Mostrar loading
    showLoading(true);

    try {
        // Se Supabase está disponível, usar APENAS ele
        if (window.supabaseClient) {
            console.log('📡 Modo: Supabase (Online)');

            // Garantir que PayrollDatabase está disponível
            if (!window.payrollDB) {
                window.payrollDB = new PayrollDatabase();
            }

            // Carregar dados do mês atual do Supabase
            await loadMonthFromSupabase(currentMonth);

            // Configurar sincronização em tempo real
            setupRealTimeSync();

            console.log('✅ Sistema inicializado com Supabase');
            showToast('✅ Conectado ao banco de dados');

        } else {
            // Modo offline (fallback)
            console.log('💾 Modo: Offline (LocalStorage)');

            // Carregar do localStorage apenas se não houver Supabase
            const saved = localStorage.getItem('flynow_monthly_data_v2');
            if (saved) {
                monthlyData = JSON.parse(saved);
            }

            // Garantir que o mês atual existe
            if (!monthlyData[currentMonth]) {
                monthlyData[currentMonth] = {
                    employees: [],
                    budget: 250000,
                    revenue: 13356453.28
                };
            }

            console.log('⚠️ Sistema em modo offline');
            showToast('⚠️ Modo offline - dados locais apenas');
        }

        // Renderizar interface
        renderTable();
        updateSummary(); if (typeof renderDashboardMetrics === 'function') renderDashboardMetrics(); if (typeof animateDashboardCards === 'function') animateDashboardCards(); if (typeof renderEvolutionChart === 'function') renderEvolutionChart();
        checkAlerts();

    } catch (error) {
        console.error('❌ Erro na inicialização:', error);
        showToast('❌ Erro ao inicializar sistema');

        // Fallback para localStorage em caso de erro
        initOfflineMode();
    } finally {
        showLoading(false);
    }
}

// ===== CARREGAR DADOS DO SUPABASE =====
async function loadMonthFromSupabase(month) {
    try {
        console.log(`📅 Carregando dados do mês ${month} do Supabase...`);

        // Garantir que existem registros para o mês
        await payrollDB.ensureMonthlyRecords(month);

        // Buscar dados do mês
        const data = await payrollDB.getMonthlyPayroll(month);

        // Converter para formato local
        updateLocalFromSupabase(data);

        console.log(`✅ ${data.length} registros carregados`);

    } catch (error) {
        console.error('❌ Erro ao carregar do Supabase:', error);
        throw error;
    }
}

// ===== CONVERTER DADOS DO SUPABASE PARA FORMATO LOCAL =====
window.updateLocalFromSupabase = function(supabaseData) {
    if (!monthlyData[currentMonth]) {
        monthlyData[currentMonth] = {
            employees: [],
            budget: 250000,
            revenue: 13356453.28
        };
    }

    monthlyData[currentMonth].employees = supabaseData.map(row => ({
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
        testStartDate: row.test_start_date || '',
        testEndDate: row.test_end_date || '',
        testValue: row.test_agreed_value || 0,
        commissionRule: row.commission_rule_code || '', // Campo agora existe no banco!
        revenueBase: row.revenue_base || 0,
        investmentBase: row.investment_base || 0,
        costsPercent: row.costs_percent || 0,
        commissionPercent: row.commission_percent || 0,
        commissionDesc: row.commission_desc || ''
    }));

    console.log('📊 Dados locais atualizados do Supabase');
}

// ===== TROCAR DE MÊS (CORRIGIDO) =====
async function changeMonth() {
    if (isLoading) {
        showToast('⏳ Aguarde a operação anterior terminar...');
        return;
    }

    const newMonth = document.getElementById('monthSelect').value;
    if (newMonth === currentMonth) return;

    showLoading(true);
    currentMonth = newMonth;

    try {
        if (window.payrollDB) {
            // Modo Supabase
            console.log(`📅 Mudando para mês ${currentMonth} (Supabase)...`);

            const monthData = await payrollDB.getMonthlyPayroll(currentMonth);

            if (monthData.length === 0) {
                // Mês vazio - copiar automaticamente do mês anterior
                console.log(`📋 Copiando dados automaticamente para ${currentMonth}...`);

                try {
                    await payrollDB.copyFromPreviousMonth(currentMonth);
                    showToast(`📋 Dados do mês anterior copiados automaticamente`);
                } catch (error) {
                    console.log('⚠️ Erro ao copiar mês anterior, criando registros vazios');
                    await payrollDB.ensureMonthlyRecords(currentMonth);
                    showToast(`📅 Novo mês criado`);
                }

                // Recarregar após criar registros
                const newData = await payrollDB.getMonthlyPayroll(currentMonth);
                updateLocalFromSupabase(newData);
            } else {
                updateLocalFromSupabase(monthData);
            }

            showToast(`✅ Mês ${currentMonth} carregado`);

        } else {
            // Modo offline
            console.log(`📅 Mudando para mês ${currentMonth} (Offline)...`);

            if (!monthlyData[currentMonth]) {
                const prevMonth = getPreviousMonth(currentMonth);

                // Copiar automaticamente do mês anterior se existir
                if (monthlyData[prevMonth] && monthlyData[prevMonth].employees.length > 0) {
                    console.log(`📋 Copiando dados offline do mês ${prevMonth} para ${currentMonth}`);

                    monthlyData[currentMonth] = JSON.parse(JSON.stringify(monthlyData[prevMonth]));

                    // Resetar valores para novo mês
                    monthlyData[currentMonth].employees.forEach(emp => {
                        emp.commission = 0;
                        emp.bonus = 0;
                        emp.status = 'pending';
                        emp.paymentDate = '';
                        emp.revenueBase = 0;
                        emp.investmentBase = 0;
                        emp.costsPercent = 0;
                        emp.commissionPercent = 0;
                        // Mantém: name, area, role, fixed, pix, startDate, employeeType
                    });

                    showToast(`📋 Dados copiados automaticamente de ${prevMonth}`);
                } else {
                    // Criar mês vazio
                    monthlyData[currentMonth] = {
                        employees: [],
                        budget: 250000,
                        revenue: 13356453.28
                    };

                    showToast(`📅 Novo mês criado`);
                }

                saveToLocalStorage();
            }
        }

        renderTable();
        updateSummary(); if (typeof renderDashboardMetrics === 'function') renderDashboardMetrics(); if (typeof animateDashboardCards === 'function') animateDashboardCards(); if (typeof renderEvolutionChart === 'function') renderEvolutionChart();
        checkAlerts();

    } catch (error) {
        console.error('❌ Erro ao mudar mês:', error);
        showToast('❌ Erro ao carregar mês');
    } finally {
        showLoading(false);
    }
}

// ===== SALVAR DADOS (CORRIGIDO) =====
async function saveData() {
    if (window.payrollDB) {
        // Modo Supabase - salvar é feito individualmente em cada operação
        console.log('💾 Dados salvos no Supabase (operação individual)');
    } else {
        // Modo offline - salvar no localStorage
        saveToLocalStorage();
    }
}

function saveToLocalStorage() {
    localStorage.setItem('flynow_monthly_data_v2', JSON.stringify(monthlyData));
    console.log('💾 Dados salvos localmente');
}

// ===== MODO OFFLINE (FALLBACK) =====
function initOfflineMode() {
    console.log('🔌 Iniciando modo offline...');

    const saved = localStorage.getItem('flynow_monthly_data_v2');
    if (saved) {
        monthlyData = JSON.parse(saved);
    }

    if (!monthlyData[currentMonth]) {
        monthlyData[currentMonth] = {
            employees: [],
            budget: 250000,
            revenue: 13356453.28
        };
    }

    renderTable();
    updateSummary();
    checkAlerts();
}

// ===== SINCRONIZAÇÃO EM TEMPO REAL =====
function setupRealTimeSync() {
    if (!window.payrollDB || !window.supabaseClient) return;

    // Limpar inscrição anterior se existir
    if (window.realtimeSubscription) {
        supabaseClient.removeChannel(window.realtimeSubscription);
    }

    // Nova inscrição
    const subscription = supabaseClient
        .channel('payroll_changes')
        .on('postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'monthly_payroll',
                filter: `month=eq.${currentMonth}`
            },
            async (payload) => {
                console.log('🔄 Mudança detectada no banco:', payload);

                // Recarregar dados
                const updatedData = await payrollDB.getMonthlyPayroll(currentMonth);
                updateLocalFromSupabase(updatedData);

                // Atualizar interface
                renderTable();
                updateSummary(); if (typeof renderDashboardMetrics === 'function') renderDashboardMetrics(); if (typeof animateDashboardCards === 'function') animateDashboardCards(); if (typeof renderEvolutionChart === 'function') renderEvolutionChart();

                showToast('🔄 Dados sincronizados');
            }
        )
        .subscribe();

    window.realtimeSubscription = subscription;
    console.log('📡 Sincronização em tempo real ativada');
}

// ===== LOADING VISUAL =====
function showLoading(show) {
    isLoading = show;

    // Criar ou atualizar overlay de loading
    let loadingOverlay = document.getElementById('loadingOverlay');

    if (!loadingOverlay) {
        loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'loadingOverlay';
        loadingOverlay.className = 'loading-overlay';
        loadingOverlay.innerHTML = `
            <div class="loading-spinner">
                <div class="spinner"></div>
                <p>Carregando...</p>
            </div>
        `;
        document.body.appendChild(loadingOverlay);
    }

    loadingOverlay.style.display = show ? 'flex' : 'none';
}

// ===== UTILITÁRIOS =====
function getPreviousMonth(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    return `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
}

function getDaysWorked(startDate) {
    if (!startDate) return 30;

    const start = new Date(startDate + 'T00:00:00'); // Garantir timezone correto
    const monthStart = new Date(currentMonth + '-01T00:00:00');
    const monthEnd = new Date(currentMonth + '-01T00:00:00');
    monthEnd.setMonth(monthEnd.getMonth() + 1);
    monthEnd.setDate(0);

    const daysInMonth = monthEnd.getDate();

    // Se começou antes do mês atual, trabalhou o mês todo
    if (start <= monthStart) {
        console.log(`✅ ${startDate} começou antes de ${currentMonth}, trabalhou ${daysInMonth} dias`);
        return daysInMonth;
    }

    // Se começou dentro do mês atual
    if (start <= monthEnd) {
        const dayOfMonth = start.getDate();
        const daysWorked = daysInMonth - dayOfMonth + 1;
        console.log(`📅 ${startDate} começou no dia ${dayOfMonth} de ${currentMonth}, trabalhou ${daysWorked} dias`);
        return daysWorked;
    }

    // Se ainda não começou
    console.log(`⏰ ${startDate} ainda não começou em ${currentMonth}`);
    return 0;
}

function getProportionalValue(value, startDate) {
    const monthEnd = new Date(currentMonth + '-01T00:00:00');
    monthEnd.setMonth(monthEnd.getMonth() + 1);
    monthEnd.setDate(0);
    const daysInMonth = monthEnd.getDate();

    const daysWorked = getDaysWorked(startDate);

    // Debug log
    console.log(`💰 Cálculo proporcional: Valor=${value}, Dias=${daysWorked}/${daysInMonth}, Resultado=${(value * daysWorked) / daysInMonth}`);

    // Se trabalhou o mês todo, retorna valor cheio
    if (daysWorked >= daysInMonth) {
        return value;
    }

    return (value * daysWorked) / daysInMonth;
}

function isNewEmployee(startDate) {
    if (!startDate) return false;

    const start = new Date(startDate);
    const monthStart = new Date(currentMonth + '-01');
    const diffTime = monthStart - start;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays < 30 && diffDays >= 0;
}

function formatMoney(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2
    }).format(value);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('pt-BR');
}

function getBadgeClass(area) {
    const badges = {
        'copy': 'badge-copy',
        'tráfego': 'badge-traffic',
        'gestão': 'badge-management',
        'edição': 'badge-editor',
        'cs': 'badge-cs'
    };
    return badges[area] || 'badge-copy';
}

function copyPix(pix, name) {
    if (!pix) {
        showToast('❌ Nenhum PIX cadastrado!');
        return;
    }
    navigator.clipboard.writeText(pix).then(() => {
        showToast(`✅ PIX de ${name} copiado!`);
    });
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (toast) {
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }
}

function checkAlerts() {
    const data = monthlyData[currentMonth];
    if (!data || !data.employees) return;

    const pendingCount = data.employees.filter(e => e.status === 'pending').length;
    const noPix = data.employees.filter(e => !e.pix).length;

    const alertBanner = document.getElementById('alertBanner');
    if (alertBanner) {
        if (pendingCount > 0 || noPix > 0) {
            let message = [];
            if (pendingCount > 0) message.push(`${pendingCount} pagamentos pendentes`);
            if (noPix > 0) message.push(`${noPix} sem PIX cadastrado`);

            alertBanner.innerHTML = `
                <h3>⚠️ Atenção Necessária</h3>
                <p>${message.join(' • ')}</p>
            `;
            alertBanner.style.display = 'block';
        } else {
            alertBanner.style.display = 'none';
        }
    }
}

function exportData() {
    const data = monthlyData[currentMonth];
    if (!data) return;

    const csvContent = [
        ['Nome', 'Área', 'Cargo', 'Comissão', 'Fixo', 'Bônus', 'Total', 'Status', 'PIX'],
        ...data.employees.map(emp => {
            const total = emp.commission + getProportionalValue(emp.fixed, emp.startDate) + getProportionalValue(emp.bonus, emp.startDate);
            return [
                emp.name,
                emp.area,
                emp.role,
                emp.commission,
                emp.fixed,
                emp.bonus,
                total,
                emp.status,
                emp.pix || ''
            ];
        })
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `folha_pagamento_${currentMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    showToast('📥 Dados exportados!');
}

// ===== INICIALIZAÇÃO ÚNICA =====
document.addEventListener('DOMContentLoaded', function() {
    console.log('🔄 DOM carregado, aguardando Supabase...');

    // Verificar se Supabase já está pronto
    if (window.supabaseClient && window.payrollDB) {
        console.log('✅ Supabase já estava pronto');
        initializeApp();
    } else {
        // Aguardar evento de que Supabase está pronto
        window.addEventListener('supabaseReady', function() {
            console.log('✅ Supabase pronto via evento');
            initializeApp();
        });

        // Fallback: se não receber o evento em 5 segundos, tentar inicializar mesmo assim
        setTimeout(() => {
            if (!window.appInitialized) {
                console.log('⚠️ Timeout aguardando Supabase, iniciando em modo offline');
                initializeApp();
            }
        }, 5000);
    }
});

// ===== CSS DO LOADING =====
const loadingStyles = `
<style>
.loading-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
}

.loading-spinner {
    text-align: center;
    color: white;
}

.spinner {
    border: 4px solid rgba(255, 255, 255, 0.3);
    border-top: 4px solid white;
    border-radius: 50%;
    width: 50px;
    height: 50px;
    animation: spin 1s linear infinite;
    margin: 0 auto 20px;
}

@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', loadingStyles);