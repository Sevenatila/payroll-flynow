// ===== MODAL FUNCTIONS FOR FLYNOW PAYROLL =====

// ===== MODAL OPENING FUNCTIONS =====

function openAddModal() {
    editingIndex = -1;
    document.getElementById('modalTitle').textContent = 'Adicionar Colaborador';
    document.getElementById('employeeForm').reset();

    // Set default start date to first day of current month
    document.getElementById('empStartDate').value = currentMonth + '-01';

    // Reset type to default (fixo) and hide test fields
    document.getElementById('empType').value = 'fixo';
    toggleTestFields();

    document.getElementById('employeeModal').classList.add('active');
}

function openEditModal(index) {
    const data = monthlyData[currentMonth];
    if (!data) return;

    editingIndex = index;
    const emp = data.employees[index];

    document.getElementById('modalTitle').textContent = 'Editar Colaborador';
    document.getElementById('empName').value = emp.name;
    document.getElementById('empArea').value = emp.area;
    document.getElementById('empRole').value = emp.role || '';
    document.getElementById('empStartDate').value = emp.startDate || '';
    document.getElementById('empCommissionRule').value = emp.commissionRule || '';
    document.getElementById('empRevenueBase').value = emp.revenueBase || 0;
    document.getElementById('empInvestmentBase').value = emp.investmentBase || 0;
    document.getElementById('empCostsPercent').value = emp.costsPercent || 0;
    document.getElementById('empCommissionPercent').value = emp.commissionPercent || 0;
    document.getElementById('empCommission').value = emp.commission;
    document.getElementById('empFixed').value = emp.fixed;
    document.getElementById('empBonus').value = emp.bonus;
    document.getElementById('empCommissionDesc').value = emp.commissionDesc || '';
    document.getElementById('empPix').value = emp.pix || '';
    document.getElementById('empPaymentDate').value = emp.paymentDate || '';
    document.getElementById('empStatus').value = emp.status || 'pending';

    // Set employee type and test fields
    document.getElementById('empType').value = emp.employeeType || 'fixo';
    document.getElementById('empTestEndDate').value = emp.testEndDate || '';
    document.getElementById('empTestValue').value = emp.testValue || '';

    // Show/hide test fields based on type
    toggleTestFields();

    // Calculate commission display
    calculateCommission();

    document.getElementById('employeeModal').classList.add('active');
}

function openDetailsModal(index) {
    const data = monthlyData[currentMonth];
    if (!data) return;

    const emp = data.employees[index];
    const daysWorked = getDaysWorked(emp.startDate);
    const isNew = isNewEmployee(emp.startDate);

    const proportionalFixed = getProportionalValue(emp.fixed, emp.startDate);
    const proportionalBonus = getProportionalValue(emp.bonus, emp.startDate);
    const total = emp.commission + proportionalFixed + proportionalBonus;

    document.getElementById('detailsTitle').textContent = `Detalhes: ${emp.name}`;

    // Calculate commission breakdown
    const revenueBase = emp.revenueBase || 0;
    const investmentBase = emp.investmentBase || 0;
    const costsPercent = emp.costsPercent || 0;
    const commissionPercent = emp.commissionPercent || 0;

    // Ordem correta: Custos aplicados PRIMEIRO no faturamento
    const afterCosts = revenueBase * (1 - costsPercent / 100);
    const netProfit = afterCosts - investmentBase;
    const calculatedCommission = netProfit * (commissionPercent / 100);

    document.getElementById('detailsContent').innerHTML = `
        <div style="display: grid; gap: 16px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div>
                    <strong>Área:</strong> ${emp.area}<br>
                    <strong>Cargo:</strong> ${emp.role || 'N/A'}<br>
                    <strong>Início:</strong> ${formatDate(emp.startDate)}<br>
                    <strong>Dias trabalhados:</strong> ${daysWorked} ${isNew ? '(NOVO)' : ''}
                </div>
                <div>
                    <strong>Status:</strong> ${emp.status || 'pending'}<br>
                    <strong>Data de pagamento:</strong> ${formatDate(emp.paymentDate)}<br>
                    <strong>PIX:</strong> ${emp.pix || 'Não cadastrado'}
                </div>
            </div>

            ${emp.commissionRule ? `
            <div style="background: #f8fafc; padding: 12px; border-radius: 8px;">
                <h4 style="margin: 0 0 8px 0;">📊 Cálculo da Comissão</h4>
                <div style="font-family: monospace; font-size: 12px;">
                    Base Faturamento: ${formatMoney(revenueBase)}<br>
                    Custos (${costsPercent}%): -${formatMoney(revenueBase * costsPercent / 100)}<br>
                    Após Custos: ${formatMoney(afterCosts)}<br>
                    Base Investimento: -${formatMoney(investmentBase)}<br>
                    Lucro Líquido: ${formatMoney(netProfit)}<br>
                    Comissão (${commissionPercent}%): ${formatMoney(calculatedCommission)}
                </div>
            </div>
            ` : ''}

            <div style="background: #f0f9ff; padding: 12px; border-radius: 8px;">
                <h4 style="margin: 0 0 8px 0;">💰 Resumo de Pagamento</h4>
                <div style="display: grid; gap: 4px;">
                    <div style="display: flex; justify-content: space-between;">
                        <span>Comissão:</span>
                        <span>${formatMoney(emp.commission)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between;">
                        <span>Fixo (proporcional):</span>
                        <span>${formatMoney(proportionalFixed)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between;">
                        <span>Bônus (proporcional):</span>
                        <span>${formatMoney(proportionalBonus)}</span>
                    </div>
                    <hr style="margin: 8px 0;">
                    <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 16px;">
                        <span>TOTAL:</span>
                        <span>${formatMoney(total)}</span>
                    </div>
                </div>
            </div>

            ${emp.commissionDesc ? `
            <div style="background: #fffbeb; padding: 12px; border-radius: 8px;">
                <h4 style="margin: 0 0 8px 0;">📝 Observações</h4>
                <p style="margin: 0; white-space: pre-wrap;">${emp.commissionDesc}</p>
            </div>
            ` : ''}
        </div>
    `;

    document.getElementById('detailsModal').classList.add('active');
}

function openHistoryModal() {
    let content = '<div style="margin-bottom: 24px;">';

    const months = Object.keys(monthlyData).sort();

    if (months.length === 0) {
        content += '<p>Nenhum histórico disponível ainda.</p>';
    } else {
        content += `
            <table style="width: 100%; border-collapse: collapse;">
                <thead style="background: #f8fafc;">
                    <tr>
                        <th style="padding: 12px; text-align: left; border-bottom: 2px solid #e2e8f0;">Mês</th>
                        <th style="padding: 12px; text-align: right; border-bottom: 2px solid #e2e8f0;">Colaboradores</th>
                        <th style="padding: 12px; text-align: right; border-bottom: 2px solid #e2e8f0;">Total Pago</th>
                        <th style="padding: 12px; text-align: right; border-bottom: 2px solid #e2e8f0;">Budget</th>
                        <th style="padding: 12px; text-align: right; border-bottom: 2px solid #e2e8f0;">Variação</th>
                    </tr>
                </thead>
                <tbody>
        `;

        months.forEach(month => {
            const data = monthlyData[month];
            const totals = calculateTotalsForMonth(month);
            const variation = totals.total - data.budget;
            const variationPercent = ((variation / data.budget) * 100).toFixed(1);
            const variationColor = variation > 0 ? '#ef4444' : '#22c55e';

            content += `
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 12px;">
                        ${new Date(month + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                        ${month === currentMonth ? '<span style="background: #3b82f6; color: white; padding: 2px 6px; border-radius: 12px; font-size: 10px; margin-left: 8px;">ATUAL</span>' : ''}
                    </td>
                    <td style="padding: 12px; text-align: right;">${data.employees.length}</td>
                    <td style="padding: 12px; text-align: right;">${formatMoney(totals.total)}</td>
                    <td style="padding: 12px; text-align: right;">${formatMoney(data.budget)}</td>
                    <td style="padding: 12px; text-align: right; color: ${variationColor};">
                        ${variation > 0 ? '+' : ''}${formatMoney(variation)}
                        <br><small>(${variationPercent}%)</small>
                    </td>
                </tr>
            `;
        });

        content += '</tbody></table>';
    }

    content += '</div>';
    document.getElementById('historyContent').innerHTML = content;
    document.getElementById('historyModal').classList.add('active');
}

function openCommissionRulesModal() {
    document.getElementById('rulesModal').classList.add('active');
}

// ===== MODAL CLOSING FUNCTIONS =====

function closeModal() {
    document.getElementById('employeeModal').classList.remove('active');
}

function closeDetailsModal() {
    document.getElementById('detailsModal').classList.remove('active');
}

function closeHistoryModal() {
    document.getElementById('historyModal').classList.remove('active');
}

function closeRulesModal() {
    document.getElementById('rulesModal').classList.remove('active');
}

// ===== FORM FUNCTIONS =====

async function saveEmployee() {
    const data = monthlyData[currentMonth];
    if (!data) return;

    const name = document.getElementById('empName').value;
    const area = document.getElementById('empArea').value;
    const role = document.getElementById('empRole').value;
    const startDate = document.getElementById('empStartDate').value;
    const employeeType = document.getElementById('empType').value;
    const testEndDate = document.getElementById('empTestEndDate').value;
    const testValue = parseFloat(document.getElementById('empTestValue').value) || 0;
    const commissionRule = document.getElementById('empCommissionRule').value;
    const revenueBase = parseFloat(document.getElementById('empRevenueBase').value) || 0;
    const investmentBase = parseFloat(document.getElementById('empInvestmentBase').value) || 0;
    const costsPercent = parseFloat(document.getElementById('empCostsPercent').value) || 0;
    const commissionPercent = parseFloat(document.getElementById('empCommissionPercent').value) || 0;
    const commission = parseFloat(document.getElementById('empCommission').value) || 0;
    const fixed = parseFloat(document.getElementById('empFixed').value) || 0;
    const bonus = parseFloat(document.getElementById('empBonus').value) || 0;
    const commissionDesc = document.getElementById('empCommissionDesc').value;
    const pix = document.getElementById('empPix').value;
    const paymentDate = document.getElementById('empPaymentDate').value;
    const status = document.getElementById('empStatus').value;

    if (!name || !area) {
        showToast('❌ Nome e área são obrigatórios!');
        return;
    }

    // Validação para colaboradores em teste
    if (employeeType === 'teste') {
        if (!testEndDate || !testValue) {
            showToast('❌ Colaboradores em teste precisam de data fim e valor acordado!');
            return;
        }
        if (new Date(testEndDate) <= new Date(startDate)) {
            showToast('❌ Data fim do teste deve ser posterior à data de início!');
            return;
        }
    }

    const employee = {
        name,
        area,
        role,
        startDate,
        employeeType,
        testEndDate: employeeType === 'teste' ? testEndDate : '',
        testValue: employeeType === 'teste' ? testValue : 0,
        testStartDate: employeeType === 'teste' ? startDate : '',
        commissionRule,
        revenueBase,
        investmentBase,
        costsPercent,
        commissionPercent,
        commission,
        fixed,
        bonus,
        commissionDesc,
        pix,
        paymentDate,
        status
    };

    try {
        // Se Supabase está disponível, usar ele
        if (window.payrollDB) {
            if (editingIndex === -1) {
                // ADICIONAR NOVO FUNCIONÁRIO NO SUPABASE
                console.log('📝 Adicionando funcionário no Supabase...');

                // 1. Criar funcionário na tabela employees
                const newEmployee = await payrollDB.addEmployee({
                    name: employee.name,
                    area: employee.area,
                    role: employee.role,
                    pix: employee.pix,
                    startDate: employee.startDate,
                    employeeType: employee.employeeType,
                    testStartDate: employee.testStartDate,
                    testEndDate: employee.testEndDate,
                    testValue: employee.testValue,
                    fixed: employee.fixed,
                    commission: employee.commission,
                    bonus: employee.bonus
                });

                // 2. Registro mensal já é criado automaticamente pelo addEmployee()
                console.log('✅ Funcionário e registro mensal criados com sucesso');

                // Se precisar de campos extras, pode atualizar aqui:
                const hasExtraFields = employee.revenueBase > 0 || employee.investmentBase > 0 || employee.costsPercent > 0 || employee.commissionPercent > 0 || employee.commissionDesc;
                if (newEmployee && newEmployee.id && hasExtraFields) {
                    await payrollDB.updateMonthlyPayroll(newEmployee.id, currentMonth, {
                        revenue_base: employee.revenueBase,
                        investment_base: employee.investmentBase,
                        costs_percent: employee.costsPercent,
                        commission_percent: employee.commissionPercent,
                        commission_desc: employee.commissionDesc
                    });
                }

                // Adicionar também localmente para atualização imediata
                data.employees.push(employee);
                showToast(`✅ ${name} adicionado e sincronizado!`);

            } else {
                // EDITAR FUNCIONÁRIO EXISTENTE
                console.log('✏️ Atualizando funcionário no Supabase...');

                // Encontrar ID do funcionário
                let employeeId = null;
                const existingEmp = await payrollDB.findEmployeeByName(employee.name);

                if (existingEmp) {
                    employeeId = existingEmp.id;

                    // Atualizar dados do funcionário
                    await payrollDB.updateEmployee(employeeId, {
                        name: employee.name,
                        area: employee.area,
                        role: employee.role,
                        pix: employee.pix,
                        employee_type: employee.employeeType,
                        test_start_date: employee.testStartDate || null,
                        test_end_date: employee.testEndDate || null,
                        test_agreed_value: employee.testValue || null
                    });

                    // Atualizar dados mensais
                    await payrollDB.updateMonthlyPayroll(employeeId, currentMonth, {
                        fixed_salary: employee.fixed,
                        commission: employee.commission,
                        bonus: employee.bonus,
                        status: employee.status || 'pending',
                        payment_date: employee.paymentDate || null,
                        revenue_base: employee.revenueBase,
                        investment_base: employee.investmentBase,
                        costs_percent: employee.costsPercent,
                        commission_percent: employee.commissionPercent,
                        commission_desc: employee.commissionDesc
                    });
                }

                // Atualizar localmente
                data.employees[editingIndex] = employee;
                showToast(`✅ ${name} atualizado e sincronizado!`);
            }

            // Recarregar dados do Supabase para garantir sincronização
            setTimeout(async () => {
                const updatedData = await payrollDB.getMonthlyPayroll(currentMonth);
                if (window.updateLocalFromSupabase) {
                    window.updateLocalFromSupabase(updatedData);
                }
            }, 500);

        } else {
            // Fallback para localStorage se Supabase não estiver disponível
            if (editingIndex === -1) {
                data.employees.push(employee);
                showToast(`✅ ${name} adicionado (modo offline)!`);
            } else {
                data.employees[editingIndex] = employee;
                showToast(`✅ ${name} atualizado (modo offline)!`);
            }
        }

        saveData();
        renderTable();
        updateSummary();
        closeModal();

    } catch (error) {
        console.error('❌ Erro ao salvar funcionário:', error);
        showToast(`❌ Erro ao salvar: ${error.message}`);

        // Em caso de erro, ainda salvar localmente
        if (editingIndex === -1) {
            data.employees.push(employee);
        } else {
            data.employees[editingIndex] = employee;
        }

        saveData();
        renderTable();
        updateSummary();
        closeModal();
    }
}

// ===== COMMISSION CALCULATION =====

function calculateCommission() {
    const revenueBase = parseFloat(document.getElementById('empRevenueBase').value) || 0;
    const investmentBase = parseFloat(document.getElementById('empInvestmentBase').value) || 0;
    const costsPercent = parseFloat(document.getElementById('empCostsPercent').value) || 0;
    const commissionPercent = parseFloat(document.getElementById('empCommissionPercent').value) || 0;

    // Ordem correta: Custos aplicados PRIMEIRO no faturamento
    const afterCosts = revenueBase * (1 - costsPercent / 100);
    const netProfit = afterCosts - investmentBase;
    const calculatedCommission = Math.max(0, netProfit * (commissionPercent / 100));

    const displayElement = document.getElementById('calculatedCommissionDisplay');
    if (displayElement) {
        displayElement.textContent = formatMoney(calculatedCommission);
    }
    document.getElementById('empCommission').value = calculatedCommission.toFixed(2);
}

function calculateTotalsForMonth(month) {
    const data = monthlyData[month];
    if (!data) return { commission: 0, fixed: 0, bonus: 0, total: 0 };

    return data.employees.reduce((acc, emp) => {
        const proportionalFixed = getProportionalValue(emp.fixed, emp.startDate);
        const proportionalBonus = getProportionalValue(emp.bonus, emp.startDate);

        return {
            commission: acc.commission + (emp.commission || 0),
            fixed: acc.fixed + proportionalFixed,
            bonus: acc.bonus + proportionalBonus,
            total: acc.total + (emp.commission || 0) + proportionalFixed + proportionalBonus
        };
    }, { commission: 0, fixed: 0, bonus: 0, total: 0 });
}

// ===== INTERFACE FUNCTIONS =====

function showToast(message) {
    // Create toast if doesn't exist
    let toast = document.getElementById('toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast';
        toast.className = 'toast';
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function checkAlerts() {
    const data = monthlyData[currentMonth];
    if (!data) return;

    const alerts = [];

    // Check for employees without PIX
    const noPix = data.employees.filter(e => !e.pix);
    if (noPix.length > 0) {
        alerts.push(`${noPix.length} colaborador(es) sem PIX cadastrado`);
    }

    // Check for payments in next 7 days
    const today = new Date();
    const next7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const upcomingPayments = data.employees.filter(e => {
        if (!e.paymentDate) return false;
        const payDate = new Date(e.paymentDate);
        return payDate >= today && payDate <= next7Days && e.status !== 'paid';
    });
    if (upcomingPayments.length > 0) {
        alerts.push(`${upcomingPayments.length} pagamento(s) nos próximos 7 dias`);
    }

    // Check for overdue payments
    const overduePayments = data.employees.filter(e => {
        if (!e.paymentDate) return false;
        const payDate = new Date(e.paymentDate);
        return payDate < today && e.status !== 'paid';
    });
    if (overduePayments.length > 0) {
        alerts.push(`${overduePayments.length} pagamento(s) em atraso`);
    }

    // Update alerts display
    const alertBanner = document.getElementById('alertBanner');
    if (alertBanner && alerts.length > 0) {
        alertBanner.innerHTML = `
            <h3>⚠️ Alertas</h3>
            <p>${alerts.join('<br>')}</p>
        `;
        alertBanner.style.display = 'block';
    } else if (alertBanner) {
        alertBanner.style.display = 'none';
    }
}

function exportData() {
    const dataStr = JSON.stringify(monthlyData[currentMonth], null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `folha_flynow_${currentMonth}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('📥 Dados exportados!');
}

function exportYearData() {
    const dataStr = JSON.stringify(monthlyData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `folha_flynow_2026_completo.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('📥 Ano completo exportado!');
}

// ===== UTILITY FUNCTIONS =====

function addNewRule() {
    showToast('🚧 Funcionalidade em desenvolvimento!');
}

// ===== EMPLOYEE TYPE FUNCTIONS =====

function toggleTestFields() {
    const empType = document.getElementById('empType').value;
    const testEndDateGroup = document.getElementById('testEndDateGroup');
    const testValueGroup = document.getElementById('testValueGroup');
    const empTestEndDate = document.getElementById('empTestEndDate');
    const empTestValue = document.getElementById('empTestValue');

    if (empType === 'teste') {
        testEndDateGroup.style.display = 'block';
        testValueGroup.style.display = 'block';
        empTestEndDate.required = true;
        empTestValue.required = true;
    } else {
        testEndDateGroup.style.display = 'none';
        testValueGroup.style.display = 'none';
        empTestEndDate.required = false;
        empTestValue.required = false;
        empTestEndDate.value = '';
        empTestValue.value = '';
    }
}

// ===== EVENT LISTENERS =====

document.addEventListener('DOMContentLoaded', function() {
    // Close modals on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });

    // ESC key to close modals
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(modal => {
                modal.classList.remove('active');
            });
        }
    });
});