// Configuração do Supabase para FlyNow Payroll
// Versão: 2.0 - Atualizada com chave correta
// Cache-buster: v2024.12.30

const SUPABASE_URL = 'https://ywduoplzvmzrgnochrxv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3ZHVvcGx6dm16cmdub2Nocnh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc1NTMxMzQsImV4cCI6MjA5MzEyOTEzNH0.LR41g74P5anX8HqP-2A3tIuJ_3YbmdYoPcpTMNIqxwU';

// Inicializar cliente Supabase
let supabaseClient;

function initSupabaseClient() {
    try {
        if (window.supabase && window.supabase.createClient) {
            const { createClient } = window.supabase;
            supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            console.log('✅ Cliente Supabase inicializado com sucesso');
            return true;
        } else {
            console.warn('⚠️ Biblioteca Supabase não carregada ainda');
            return false;
        }
    } catch (error) {
        console.error('❌ Erro ao inicializar cliente Supabase:', error);
        return false;
    }
}

// Tentar inicializar imediatamente
if (!initSupabaseClient()) {
    // Se falhou, aguardar até 5 segundos pela biblioteca
    let attempts = 0;
    const maxAttempts = 20;

    const waitForSupabase = setInterval(() => {
        attempts++;

        if (initSupabaseClient() || attempts >= maxAttempts) {
            clearInterval(waitForSupabase);

            if (supabaseClient) {
                console.log('📡 Supabase carregado e pronto para uso');

                // Disponibilizar globalmente
                window.supabaseClient = supabaseClient;

                // Garantir que existe uma instância da PayrollDatabase
                if (!window.payrollDB) {
                    window.payrollDB = new PayrollDatabase();
                }

                // Disparar evento customizado para avisar que está pronto
                window.dispatchEvent(new CustomEvent('supabaseReady'));

            } else {
                console.error('❌ Falha ao carregar Supabase após 10 segundos');
            }
        }
    }, 500);
}

// ===== FUNÇÕES DE DATABASE =====

class PayrollDatabase {
    constructor() {
        this.currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    }

    // ===== COLABORADORES =====

    async getEmployees() {
        try {
            console.log('📋 Buscando colaboradores...');

            const { data, error } = await supabaseClient
                .from('employees')
                .select('*')
                .eq('active', true) // Campo active agora existe!
                .order('area', { ascending: true })
                .order('name', { ascending: true });

            if (error) {
                console.error('❌ Erro ao buscar colaboradores:', error);
                throw error;
            }

            console.log(`✅ ${data?.length || 0} colaboradores encontrados`);
            return data || [];
        } catch (error) {
            console.error('❌ Erro geral ao buscar colaboradores:', error);
            return [];
        }
    }

    async addEmployee(employeeData) {
        try {
            const insertData = {
                name: employeeData.name,
                area: employeeData.area,
                role: employeeData.role,
                pix: employeeData.pix || '',
                start_date: employeeData.startDate,
                employee_type: employeeData.employeeType || 'fixo',
                test_start_date: employeeData.testStartDate || null,
                test_end_date: employeeData.testEndDate || null,
                test_agreed_value: employeeData.testValue || null
            };

            // Campo active agora existe, definir como true para novos colaboradores
            insertData.active = true;

            const { data, error } = await supabaseClient
                .from('employees')
                .insert([insertData])
                .select()
                .single();

            if (error) throw error;

            // Criar registro mensal inicial (se não existir)
            try {
                await this.createMonthlyPayroll(data.id, this.currentMonth, {
                    fixed_salary: employeeData.fixed || 0,
                    commission: employeeData.commission || 0,
                    bonus: employeeData.bonus || 0
                });
                console.log('✅ Registro mensal criado ou já existia');
            } catch (error) {
                console.log('ℹ️ Registro mensal já existe, continuando...');
            }

            return data;
        } catch (error) {
            console.error('Erro ao adicionar colaborador:', error);
            throw error;
        }
    }

    async updateEmployee(employeeId, employeeData) {
        try {
            const { data, error } = await supabaseClient
                .from('employees')
                .update({
                    name: employeeData.name,
                    area: employeeData.area,
                    role: employeeData.role,
                    pix: employeeData.pix,
                    employee_type: employeeData.employeeType || 'fixo',
                    test_start_date: employeeData.testStartDate || null,
                    test_end_date: employeeData.testEndDate || null,
                    test_agreed_value: employeeData.testValue || null
                })
                .eq('id', employeeId)
                .select()
                .single();

            if (error) throw error;
            return data;
        } catch (error) {
            console.error('Erro ao atualizar colaborador:', error);
            throw error;
        }
    }

    async deleteEmployee(employeeId) {
        try {
            // Agora que o campo active existe, desativa em vez de deletar
            const { error } = await supabaseClient
                .from('employees')
                .update({ active: false })
                .eq('id', employeeId);

            if (error) throw error;
            return true;
        } catch (error) {
            console.error('Erro ao remover colaborador:', error);
            throw error;
        }
    }

    // ===== FOLHA MENSAL =====

    async getMonthlyPayroll(month = this.currentMonth) {
        try {
            console.log(`📊 Buscando dados do mês ${month}...`);

            // Primeira busca: dados da folha mensal
            const { data: payrollData, error: payrollError } = await supabaseClient
                .from('monthly_payroll')
                .select('*')
                .eq('month', month);

            if (payrollError) {
                console.error('Erro na busca da folha:', payrollError);
                return [];
            }

            if (!payrollData || payrollData.length === 0) {
                console.log(`📭 Nenhum registro encontrado para ${month}`);
                return [];
            }

            // Segunda busca: dados dos colaboradores
            const employeeIds = payrollData.map(row => row.employee_id);
            const { data: employeesData, error: employeesError } = await supabaseClient
                .from('employees')
                .select('*')
                .in('id', employeeIds)
                .eq('active', true); // Campo active agora existe!

            if (employeesError) {
                console.error('Erro na busca de colaboradores:', employeesError);
                return [];
            }

            // Combinar dados manualmente
            const combinedData = payrollData.map(payroll => {
                const employee = employeesData.find(emp => emp.id === payroll.employee_id);

                if (!employee) {
                    // Colaborador inativo ou removido - filtrar silenciosamente
                    return null;
                }

                return {
                    employee_id: payroll.employee_id,
                    employee_name: employee.name,
                    employee_area: employee.area,
                    employee_role: employee.role,
                    employee_pix: employee.pix,
                    employee_start_date: employee.start_date,
                    employee_type: employee.employee_type,
                    test_start_date: employee.test_start_date,
                    test_end_date: employee.test_end_date,
                    test_agreed_value: employee.test_agreed_value,
                    fixed_salary: payroll.fixed_salary,
                    commission: payroll.commission,
                    bonus: payroll.bonus,
                    status: payroll.status,
                    payment_date: payroll.payment_date,
                    commission_rule_code: payroll.commission_rule_code, // Campo agora existe!
                    revenue_base: payroll.revenue_base,
                    investment_base: payroll.investment_base,
                    costs_percent: payroll.costs_percent,
                    commission_percent: payroll.commission_percent,
                    commission_desc: payroll.commission_desc
                };
            }).filter(Boolean); // Remove nulls

            console.log(`✅ ${combinedData.length} registros processados para ${month}`);
            return combinedData;

        } catch (error) {
            console.error('❌ Erro geral ao buscar folha mensal:', error);
            return [];
        }
    }

    async createMonthlyPayroll(employeeId, month, payrollData) {
        try {
            console.log(`💾 Criando registro: Colaborador ${employeeId}, Mês ${month}`);

            const { data, error } = await supabaseClient
                .from('monthly_payroll')
                .insert([{
                    employee_id: employeeId,
                    month: month,
                    fixed_salary: payrollData.fixed_salary || 0,
                    commission: payrollData.commission || 0,
                    bonus: payrollData.bonus || 0,
                    status: payrollData.status || 'pending',
                    payment_date: payrollData.payment_date || null,
                    commission_rule_id: payrollData.commission_rule_id || null,
                    revenue_base: payrollData.revenue_base || 0,
                    investment_base: payrollData.investment_base || 0,
                    costs_percent: payrollData.costs_percent || 0,
                    commission_percent: payrollData.commission_percent || 0,
                    commission_desc: payrollData.commission_desc || '',
                    commission_rule_code: payrollData.commission_rule_code || null // Campo agora existe!
                }])
                .select()
                .maybeSingle();

            if (error && error.code !== '23505') { // 23505 = unique constraint violation
                console.error('❌ Erro SQL na criação:', error);
                throw error;
            }

            // Se o registro já existir, apenas retornar sucesso
            if (error && error.code === '23505') {
                console.log('ℹ️ Folha mensal já existe, continuando...');
                return null;
            }

            console.log('✅ Registro criado com sucesso:', data);
            return data;
        } catch (error) {
            // Se for erro de constraint duplicada, ignorar
            if (error.code === '23505') {
                console.log('ℹ️ Folha mensal já existe para este colaborador no mês, ignorando...');
                return null;
            }
            console.error('❌ Erro ao criar folha mensal:', error);
            throw error;
        }
    }

    async updateMonthlyPayroll(employeeId, month, updates) {
        try {
            const { data, error } = await supabaseClient
                .from('monthly_payroll')
                .update(updates)
                .eq('employee_id', employeeId)
                .eq('month', month)
                .select()
                .single();

            if (error) throw error;
            return data;
        } catch (error) {
            console.error('Erro ao atualizar folha mensal:', error);
            throw error;
        }
    }

    async markAsPaid(employeeId, month, paymentDate = new Date().toISOString().split('T')[0]) {
        return this.updateMonthlyPayroll(employeeId, month, {
            status: 'paid',
            payment_date: paymentDate
        });
    }

    async markAsPending(employeeId, month) {
        return this.updateMonthlyPayroll(employeeId, month, {
            status: 'pending',
            payment_date: null
        });
    }

    // ===== REGRAS DE COMISSÃO =====

    async getCommissionRules() {
        try {
            const { data, error } = await supabaseClient
                .from('commission_rules')
                .select('*')
                .eq('active', true)
                .order('name');

            if (error) throw error;
            return data || [];
        } catch (error) {
            console.error('Erro ao buscar regras de comissão:', error);
            return [];
        }
    }

    // ===== RELATÓRIOS =====

    async getMonthSummary(month = this.currentMonth) {
        try {
            const { data, error } = await supabaseClient
                .from('v_current_month_summary')
                .select('*');

            if (error) throw error;
            return data || [];
        } catch (error) {
            console.error('Erro ao buscar resumo mensal:', error);
            return [];
        }
    }

    async getTotalsByStatus(month = this.currentMonth) {
        try {
            const { data, error } = await supabaseClient
                .from('monthly_payroll')
                .select('status, fixed_salary, commission, bonus, total_amount')
                .eq('month', month);

            if (error) throw error;

            const totals = {
                total: 0,
                paid: 0,
                pending: 0,
                totalCount: data.length,
                paidCount: 0,
                pendingCount: 0
            };

            data.forEach(row => {
                const amount = row.total_amount || 0;
                totals.total += amount;

                if (row.status === 'paid') {
                    totals.paid += amount;
                    totals.paidCount++;
                } else {
                    totals.pending += amount;
                    totals.pendingCount++;
                }
            });

            return totals;
        } catch (error) {
            console.error('Erro ao calcular totais:', error);
            return { total: 0, paid: 0, pending: 0, totalCount: 0, paidCount: 0, pendingCount: 0 };
        }
    }

    // ===== MIGRAÇÃO DO LOCALSTORAGE =====

    async migrateFromLocalStorage() {
        try {
            const localData = localStorage.getItem('flynow_monthly_data_v2');
            if (!localData) {
                console.log('Nenhum dado local encontrado para migração');
                return false;
            }

            const monthlyData = JSON.parse(localData);
            console.log('Iniciando migração de dados locais...');

            for (const [month, data] of Object.entries(monthlyData)) {
                if (!data.employees) continue;

                for (const emp of data.employees) {
                    // Primeiro, criar/encontrar colaborador
                    let employee = await this.findEmployeeByName(emp.name);

                    if (!employee) {
                        employee = await this.addEmployee({
                            name: emp.name,
                            area: emp.area,
                            role: emp.role,
                            pix: emp.pix || '',
                            startDate: emp.startDate || '2023-01-01'
                        });
                    }

                    // Criar registro mensal
                    await this.createMonthlyPayroll(employee.id, month, {
                        fixed_salary: emp.fixed || 0,
                        commission: emp.commission || 0,
                        bonus: emp.bonus || 0,
                        status: emp.status || 'pending',
                        payment_date: emp.paymentDate || null,
                        revenue_base: emp.revenueBase || 0,
                        investment_base: emp.investmentBase || 0,
                        costs_percent: emp.costsPercent || 0,
                        commission_percent: emp.commissionPercent || 0,
                        commission_desc: emp.commissionDesc || ''
                    }).catch(e => {
                        // Pode ser que já existe, apenas atualiza
                        if (e.message.includes('duplicate')) {
                            this.updateMonthlyPayroll(employee.id, month, {
                                fixed_salary: emp.fixed || 0,
                                commission: emp.commission || 0,
                                bonus: emp.bonus || 0,
                                status: emp.status || 'pending',
                                payment_date: emp.paymentDate || null
                            });
                        }
                    });
                }
            }

            console.log('Migração concluída com sucesso!');
            return true;
        } catch (error) {
            console.error('Erro na migração:', error);
            return false;
        }
    }

    async findEmployeeByName(name) {
        try {
            const { data, error } = await supabaseClient
                .from('employees')
                .select('*')
                .eq('name', name)
                .eq('active', true) // Campo active agora existe!
                .order('created_at', { ascending: false }); // Pegar o mais recente

            if (error) {
                console.error(`❌ Erro ao buscar colaborador ${name}:`, error);
                return null;
            }

            // Se há múltiplos resultados, pegar o primeiro (mais recente)
            if (data && data.length > 0) {
                if (data.length > 1) {
                    console.warn(`⚠️ Encontrados ${data.length} colaboradores com nome "${name}", usando o mais recente`);
                }
                return data[0];
            }

            return null;
        } catch (error) {
            console.error(`❌ Erro geral ao buscar ${name}:`, error);
            return null;
        }
    }

    // ===== FUNÇÕES ADICIONAIS =====

    async ensureMonthlyRecords(month) {
        try {
            console.log(`🔄 Garantindo registros para o mês ${month}...`);

            // Buscar todos os colaboradores ativos
            const employees = await this.getEmployees();

            for (const emp of employees) {
                // Verificar se já existe registro para este mês
                const { data, error } = await supabaseClient
                    .from('monthly_payroll')
                    .select('id')
                    .eq('employee_id', emp.id)
                    .eq('month', month)
                    .maybeSingle();

                if (error) {
                    console.error(`❌ Erro ao verificar registro de ${emp.name}:`, error);
                    continue;
                }

                // Se não existe registro, criar
                if (!data) {
                    try {
                        await this.createMonthlyPayroll(emp.id, month, {
                            fixed_salary: 0,
                            commission: 0,
                            bonus: 0,
                            status: 'pending'
                        });
                        console.log(`✅ Registro criado para ${emp.name} em ${month}`);
                    } catch (createError) {
                        console.error(`❌ Erro ao criar registro para ${emp.name}:`, createError);
                    }
                } else {
                    console.log(`📋 Registro já existe para ${emp.name} em ${month}`);
                }
            }
        } catch (error) {
            console.error('Erro ao garantir registros mensais:', error);
        }
    }

    async copyFromPreviousMonth(targetMonth) {
        try {
            console.log(`📋 Copiando dados para ${targetMonth}...`);

            // Calcular mês anterior
            const [year, month] = targetMonth.split('-').map(Number);
            const prevMonth = month === 1 ? 12 : month - 1;
            const prevYear = month === 1 ? year - 1 : year;
            const previousMonth = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;

            // Buscar dados do mês anterior
            const previousData = await this.getMonthlyPayroll(previousMonth);

            if (previousData.length === 0) {
                throw new Error('Nenhum dado encontrado no mês anterior');
            }

            // Verificar configurações de cópia automática
            const autoCopySettings = window.autoCopySettings ? window.autoCopySettings.settings : {
                copyFixed: true,
                copyBonus: false,
                copyCommissions: false,
                copyStatus: false
            };

            // Copiar dados com configurações
            for (const data of previousData) {
                const newRecord = {
                    fixed_salary: autoCopySettings.copyFixed ? data.fixed_salary : 0,
                    commission: autoCopySettings.copyCommissions ? data.commission : 0,
                    bonus: autoCopySettings.copyBonus ? data.bonus : 0,
                    status: autoCopySettings.copyStatus ? data.status : 'pending',
                    payment_date: autoCopySettings.copyStatus ? data.payment_date : null,
                    revenue_base: autoCopySettings.copyCommissions ? data.revenue_base : 0,
                    investment_base: autoCopySettings.copyCommissions ? data.investment_base : 0,
                    costs_percent: autoCopySettings.copyCommissions ? data.costs_percent : 0,
                    commission_percent: autoCopySettings.copyCommissions ? data.commission_percent : 0,
                    commission_rule_code: autoCopySettings.copyCommissions ? data.commission_rule_code : null, // Campo agora existe!
                    commission_desc: autoCopySettings.copyCommissions ? data.commission_desc : ''
                };

                await this.createMonthlyPayroll(data.employee_id, targetMonth, newRecord);
            }

            console.log(`✅ ${previousData.length} registros copiados de ${previousMonth} para ${targetMonth}`);

            // Notificar se habilitado
            if (window.autoCopySettings) {
                window.autoCopySettings.showCopyNotification(
                    `📋 Dados copiados de ${previousMonth} para ${targetMonth}`
                );
            }

        } catch (error) {
            console.error('Erro ao copiar mês anterior:', error);
            throw error;
        }
    }

    // ===== SINCRONIZAÇÃO EM TEMPO REAL =====

    subscribeToChanges(callback) {
        const subscription = supabaseClient
            .channel('payroll_changes')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'monthly_payroll' },
                callback
            )
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'employees' },
                callback
            )
            .subscribe();

        return subscription;
    }

    unsubscribe(subscription) {
        supabaseClient.removeChannel(subscription);
    }
}

// Se conseguiu inicializar imediatamente, disponibilizar globalmente
if (supabaseClient) {
    window.supabaseClient = supabaseClient;
    if (!window.payrollDB) {
        window.payrollDB = new PayrollDatabase();
    }
}

console.log('📡 Configuração do Supabase carregada');