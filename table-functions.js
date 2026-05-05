// ===== TABLE RENDERING AND MANAGEMENT =====

// ===== TABLE FILTERING =====
function filterByArea(area) {
    // Update active filter button
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');

    renderTable(area);
}

// ===== TABLE RENDERING =====
function renderTable(filter = currentFilter) {
    currentFilter = filter;
    const tbodies = document.querySelectorAll('.employees-tbody');
    if (tbodies.length === 0) return;

    const data = monthlyData[currentMonth];
    if (!data) {
        tbodies.forEach(tb => tb.innerHTML = '');
        return;
    }

    // Aplicar busca textual (se houver termo definido)
    let employeesPool = data.employees;
    if (typeof employeeSearchTerm === 'string' && employeeSearchTerm.trim() !== '') {
        const term = employeeSearchTerm.trim().toLowerCase();
        employeesPool = employeesPool.filter(e =>
            (e.name && e.name.toLowerCase().includes(term)) ||
            (e.role && e.role.toLowerCase().includes(term))
        );
    }

    // Aplicar restrição de visão (usuário com acesso restrito vê só o próprio)
    if (window.__restrictedEmployeeId) {
        employeesPool = employeesPool.filter(e => e.id === window.__restrictedEmployeeId);
    }

    const filtered = filter === 'all'
        ? employeesPool
        : employeesPool.filter(e => e.area === filter);

    let rowsHtml = '';
    filtered.forEach((emp) => {
        const globalIndex = data.employees.indexOf(emp);

        const daysWorked = getDaysWorked(emp.startDate);
        const isNew = isNewEmployee(emp.startDate);

        // Calculate proportional fixed salary if needed
        const proportionalFixed = getProportionalValue(emp.fixed, emp.startDate);
        const proportionalBonus = getProportionalValue(emp.bonus, emp.startDate);
        const total = emp.commission + proportionalFixed + proportionalBonus;

        // Debug total para JOOAOA
        if (emp.name && emp.name.includes('JOOAOA')) {
            console.log('💵 Cálculo JOOAOA:', {
                daysWorked,
                proportionalFixed,
                proportionalBonus,
                commission: emp.commission,
                total
            });
        }

        rowsHtml += `<tr>
            <td>
                <div class="employee-info">
                    <div class="employee-header">
                        <span class="employee-name">${emp.name}</span>
                        ${isNew ? '<span class="new-badge">✨ NOVO</span>' : ''}
                    </div>
                    <div class="employee-details">
                        <span class="employee-role">${emp.role || 'Sem cargo definido'}</span>
                    </div>
                    <div class="badge-group">
                        <span class="badge ${getBadgeClass(emp.area)}">${emp.area.toUpperCase()}</span>
                        ${emp.employeeType === 'teste'
                            ? '<span class="test-badge">🧪 TESTE</span>'
                            : '<span class="fixed-badge">✓ FIXO</span>'}
                        ${emp.employeeType === 'teste' && emp.testEndDate
                            ? `<span class="badge" style="background: linear-gradient(135deg, #ff9a56, #ff6b6b); color: white; font-size: 0.75rem;">⏰ Até ${new Date(emp.testEndDate).toLocaleDateString('pt-BR')}</span>`
                            : ''}
                    </div>
                </div>
            </td>
            <td>
                <input type="date"
                       class="input-date"
                       value="${emp.startDate || ''}"
                       onchange="updateValue(${globalIndex}, 'startDate', this.value)"
                       style="max-width: 140px;">
            </td>
            <td>
                <span class="days-worked">${daysWorked} dias</span>
                ${daysWorked < 30 ? '<div style="font-size: 11px; color: #f59e0b; font-weight: 600;">Proporcional</div>' : ''}
            </td>
            <td>
                <input type="number"
                       class="table-input currency"
                       value="${emp.commission.toFixed(2)}"
                       onchange="updateValue(${globalIndex}, 'commission', this.value)"
                       step="0.01">
                <div class="money-cell money-positive" style="font-size: 0.85rem; margin-top: 4px;">
                    ${formatMoney(emp.commission)}
                </div>
            </td>
            <td>
                <input type="number"
                       class="table-input currency"
                       value="${emp.fixed.toFixed(2)}"
                       onchange="updateValue(${globalIndex}, 'fixed', this.value)"
                       step="0.01">
                ${daysWorked < 30 ? `<div class="money-cell money-positive" style="font-size: 0.85rem; margin-top: 4px;">Prop: ${formatMoney(proportionalFixed)}</div>` : ''}
            </td>
            <td>
                <input type="number"
                       class="table-input currency"
                       value="${emp.bonus.toFixed(2)}"
                       onchange="updateValue(${globalIndex}, 'bonus', this.value)"
                       step="0.01">
                ${daysWorked < 30 ? `<div class="money-cell money-positive" style="font-size: 0.85rem; margin-top: 4px;">Prop: ${formatMoney(proportionalBonus)}</div>` : ''}
            </td>
            <td>
                <div class="money-total">${formatMoney(total)}</div>
            </td>
            <td>
                ${emp.pix ?
                    `<span class="pix-display" onclick="copyPix('${emp.pix}', '${emp.name}')" title="Clique para copiar">${emp.pix.substring(0, 18)}${emp.pix.length > 18 ? '...' : ''}</span>`
                    : '<span class="no-pix">⚠️ Sem PIX</span>'}
            </td>
            <td>
                <input type="date"
                       class="input-date"
                       value="${emp.paymentDate || ''}"
                       onchange="updateValue(${globalIndex}, 'paymentDate', this.value)"
                       style="max-width: 140px;">
            </td>
            <td>
                <select class="table-select"
                        onchange="updateValue(${globalIndex}, 'status', this.value)">
                    <option value="pending" ${emp.status === 'pending' ? 'selected' : ''}>⏳ Pendente</option>
                    <option value="scheduled" ${emp.status === 'scheduled' ? 'selected' : ''}>📅 Agendado</option>
                    <option value="paid" ${emp.status === 'paid' ? 'selected' : ''}>✅ Pago</option>
                </select>
                <div style="margin-top: 4px;">
                    <span class="status-pill status-${emp.status || 'pending'}">
                        ${emp.status === 'paid' ? 'Pago' : emp.status === 'scheduled' ? 'Agendado' : 'Pendente'}
                    </span>
                </div>
            </td>
            <td>
                <div class="action-btns">
                    <button class="btn-icon btn-view" onclick="openDetailsModal(${globalIndex})" title="Ver Detalhes">
                        👁️
                    </button>
                    <button class="btn-icon btn-edit" onclick="openEditModal(${globalIndex})" title="Editar">
                        ✏️
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteEmployee(${globalIndex})" title="Remover">
                        🗑️
                    </button>
                </div>
            </td>
        </tr>`;
    });

    // Add total row
    const totals = calculateTotals(filtered);
    const totalRowHtml = `
        <tr class="total-row">
            <td colspan="3"><strong>TOTAL</strong></td>
            <td class="money-value"><strong>${formatMoney(totals.commission)}</strong></td>
            <td class="money-value"><strong>${formatMoney(totals.fixed)}</strong></td>
            <td class="money-value"><strong>${formatMoney(totals.bonus)}</strong></td>
            <td class="money-value"><strong>${formatMoney(totals.total)}</strong></td>
            <td colspan="4"></td>
        </tr>
    `;

    const finalHtml = rowsHtml + totalRowHtml;
    tbodies.forEach(tb => tb.innerHTML = finalHtml);
}

// ===== SEARCH STATE (usado pela view Colaboradores) =====
let employeeSearchTerm = '';
function searchEmployees(term) {
    employeeSearchTerm = term || '';
    renderTable();
}

// ===== CALCULATIONS =====
function calculateTotals(employeeList = null) {
    const data = monthlyData[currentMonth];
    if (!data) return { commission: 0, fixed: 0, bonus: 0, total: 0 };

    const employees = employeeList || data.employees;

    return employees.reduce((acc, emp) => {
        const proportionalFixed = getProportionalValue(emp.fixed, emp.startDate);
        const proportionalBonus = getProportionalValue(emp.bonus, emp.startDate);

        return {
            commission: acc.commission + emp.commission,
            fixed: acc.fixed + proportionalFixed,
            bonus: acc.bonus + proportionalBonus,
            total: acc.total + emp.commission + proportionalFixed + proportionalBonus
        };
    }, { commission: 0, fixed: 0, bonus: 0, total: 0 });
}

function calculateByStatus() {
    const data = monthlyData[currentMonth];
    if (!data) return {
        paid: { total: 0 },
        pending: { total: 0 },
        scheduled: { total: 0 },
        paidCount: 0,
        pendingCount: 0,
        scheduledCount: 0
    };

    const paid = data.employees.filter(e => e.status === 'paid');
    const pending = data.employees.filter(e => e.status === 'pending');
    const scheduled = data.employees.filter(e => e.status === 'scheduled');

    return {
        paid: calculateTotals(paid),
        pending: calculateTotals(pending),
        scheduled: calculateTotals(scheduled),
        paidCount: paid.length,
        pendingCount: pending.length,
        scheduledCount: scheduled.length
    };
}

// ===== SUMMARY UPDATE =====
function updateSummary() {
    const data = monthlyData[currentMonth];
    if (!data) return;

    const totals = calculateTotals();
    const byStatus = calculateByStatus();

    // Total a pagar
    document.getElementById('grandTotal').textContent = formatMoney(totals.total);
    document.getElementById('totalPercentage').textContent =
        `${((totals.total / data.revenue) * 100).toFixed(2)}% do faturamento`;

    // Já pago
    document.getElementById('totalPaid').textContent = formatMoney(byStatus.paid.total);
    document.getElementById('paidCount').textContent = `${byStatus.paidCount} colaboradores`;

    // Pendente
    document.getElementById('totalPending').textContent = formatMoney(byStatus.pending.total);
    document.getElementById('pendingCount').textContent = `${byStatus.pendingCount} colaboradores`;

    // Custo por colaborador
    const avgCost = data.employees.length > 0 ? totals.total / data.employees.length : 0;
    document.getElementById('avgCost').textContent = formatMoney(avgCost);
    document.getElementById('totalEmployees').textContent = `${data.employees.length} colaboradores ativos`;

    // Fixo vs Variável
    const fixedTotal = totals.fixed + totals.bonus;
    const variableTotal = totals.commission;
    const fixedPct = totals.total > 0 ? ((fixedTotal / totals.total) * 100).toFixed(0) : 0;
    const variablePct = totals.total > 0 ? ((variableTotal / totals.total) * 100).toFixed(0) : 0;
    document.getElementById('fixedVsVariable').textContent = `${fixedPct}% / ${variablePct}%`;

    // Total comissões
    document.getElementById('totalCommissions').textContent = formatMoney(totals.commission);

    // Novos no mês
    const newEmployees = data.employees.filter(emp => isNewEmployee(emp.startDate));
    document.getElementById('newEmployees').textContent = newEmployees.length;
}

// ===== VALUE UPDATE =====
async function updateValue(index, field, value) {
    const data = monthlyData[currentMonth];
    if (!data || !data.employees[index]) return;

    const emp = data.employees[index];

    // Convert numeric values
    if (['commission', 'fixed', 'bonus', 'revenueBase', 'investmentBase', 'costsPercent', 'commissionPercent'].includes(field)) {
        value = parseFloat(value) || 0;
    }

    // Atualizar no Supabase PRIMEIRO (fonte de verdade)
    if (window.payrollDB) {
        try {
            const existingEmp = await payrollDB.findEmployeeByName(emp.name);

            if (existingEmp) {
                // Mapear campos para o Supabase
                const updates = {};

                switch(field) {
                    case 'fixed':
                        updates.fixed_salary = value;
                        break;
                    case 'commission':
                        updates.commission = value;
                        break;
                    case 'bonus':
                        updates.bonus = value;
                        break;
                    case 'status':
                        updates.status = value;
                        break;
                    case 'paymentDate':
                        updates.payment_date = value || null;
                        break;
                    case 'startDate':
                        // Atualizar na tabela employees
                        await payrollDB.updateEmployee(existingEmp.id, { start_date: value });
                        break;
                    case 'revenueBase':
                        updates.revenue_base = value;
                        break;
                    case 'investmentBase':
                        updates.investment_base = value;
                        break;
                    case 'costsPercent':
                        updates.costs_percent = value;
                        break;
                    case 'commissionPercent':
                        updates.commission_percent = value;
                        break;
                }

                // Se há atualizações para monthly_payroll, aplicar
                if (Object.keys(updates).length > 0) {
                    await payrollDB.updateMonthlyPayroll(existingEmp.id, currentMonth, updates);
                }

                console.log(`✅ Campo ${field} atualizado no Supabase`);

                // Recarregar dados do banco (fonte de verdade)
                const updatedData = await payrollDB.getMonthlyPayroll(currentMonth);
                if (window.updateLocalFromSupabase) {
                    window.updateLocalFromSupabase(updatedData);
                }
            }
        } catch (error) {
            console.error('❌ Erro ao atualizar no Supabase:', error);
            showToast('⚠️ Erro na sincronização com banco');
        }
    } else {
        // Fallback para localStorage apenas se não houver Supabase
        data.employees[index][field] = value;
        saveData();
    }

    // Update displays
    renderTable();
    updateSummary();
}

// ===== EMPLOYEE MANAGEMENT =====
async function deleteEmployee(index) {
    const data = monthlyData[currentMonth];
    if (!data || !data.employees[index]) return;

    const employee = data.employees[index];

    if (confirm(`Tem certeza que deseja remover ${employee.name}?`)) {
        // Remover do Supabase PRIMEIRO (fonte de verdade)
        if (window.payrollDB) {
            try {
                const existingEmp = await payrollDB.findEmployeeByName(employee.name);

                if (existingEmp) {
                    // Marcar como inativo no Supabase (não deletar fisicamente)
                    await payrollDB.deleteEmployee(existingEmp.id);
                    console.log(`✅ ${employee.name} removido do Supabase`);

                    // Recarregar dados do banco (fonte de verdade)
                    const updatedData = await payrollDB.getMonthlyPayroll(currentMonth);
                    if (window.updateLocalFromSupabase) {
                        window.updateLocalFromSupabase(updatedData);
                    }

                    showToast('✅ Colaborador removido do banco');
                }
            } catch (error) {
                console.error('❌ Erro ao remover do Supabase:', error);
                showToast('❌ Erro ao remover do banco');
                return; // Não remove localmente se falhar no banco
            }
        } else {
            // Apenas se não houver Supabase
            data.employees.splice(index, 1);
            saveData();
        }

        renderTable();
        updateSummary();
    }
}