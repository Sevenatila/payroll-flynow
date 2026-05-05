/* ===== AUTENTICAÇÃO E PERMISSÕES ===== */

const AUTH_STATE = {
    user: null,
    permissions: null
};

async function waitForSupabase(maxMs = 5000) {
    const start = Date.now();
    while (!window.supabaseClient && Date.now() - start < maxMs) {
        await new Promise(r => setTimeout(r, 100));
    }
    return !!window.supabaseClient;
}

async function checkAuthAndPermissions() {
    const ready = await waitForSupabase();
    if (!ready) {
        console.error('Supabase client não inicializou');
        showLoginScreen('Erro ao conectar ao banco de dados');
        return false;
    }

    const { data: { session } } = await window.supabaseClient.auth.getSession();

    if (!session) {
        showLoginScreen();
        return false;
    }

    AUTH_STATE.user = session.user;

    const { data: perms, error } = await window.supabaseClient
        .from('user_permissions')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

    if (error) {
        console.error('Erro ao buscar permissões:', error);
        await window.supabaseClient.auth.signOut();
        showLoginScreen('Erro ao buscar permissões: ' + error.message);
        return false;
    }

    if (!perms) {
        await window.supabaseClient.auth.signOut();
        showLoginScreen('Usuário sem permissões cadastradas. Contate o administrador.');
        return false;
    }

    AUTH_STATE.permissions = perms;
    hideLoginScreen();
    applyAccessRestrictions();
    updateAccountInfo();
    return true;
}

async function signIn(event) {
    if (event) event.preventDefault();

    const email = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value;

    if (!email || !password) {
        showLoginError('Preencha e-mail e senha');
        return;
    }

    showLoginError('');
    const btn = document.getElementById('loginButton');
    if (btn) { btn.disabled = true; btn.textContent = 'Entrando...'; }

    const { error } = await window.supabaseClient.auth.signInWithPassword({ email, password });

    if (btn) { btn.disabled = false; btn.textContent = 'Entrar'; }

    if (error) {
        showLoginError(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos' : error.message);
        return;
    }

    const ok = await checkAuthAndPermissions();
    if (ok) {
        if (typeof loadMonthFromSupabase === 'function' && typeof currentMonth !== 'undefined') {
            try {
                await loadMonthFromSupabase(currentMonth);
                if (typeof renderTable === 'function') renderTable();
                if (typeof updateSummaryCards === 'function') updateSummaryCards();
            } catch (e) {
                console.warn('Erro recarregando dados após login:', e);
            }
        }
        if (typeof showToast === 'function') showToast('✅ Login efetuado');
    }
}

async function signOut() {
    if (!confirm('Deseja realmente sair?')) return;
    await window.supabaseClient.auth.signOut();
    AUTH_STATE.user = null;
    AUTH_STATE.permissions = null;
    window.__restrictedEmployeeId = null;
    showLoginScreen();
    if (typeof showToast === 'function') showToast('👋 Sessão encerrada');
}

async function changePassword() {
    const newPassword = prompt('Digite a nova senha (mínimo 6 caracteres):');
    if (!newPassword) return;
    if (newPassword.length < 6) {
        if (typeof showToast === 'function') showToast('❌ Senha muito curta');
        return;
    }

    const { error } = await window.supabaseClient.auth.updateUser({ password: newPassword });
    if (error) {
        if (typeof showToast === 'function') showToast('❌ ' + error.message);
        return;
    }
    if (typeof showToast === 'function') showToast('✅ Senha alterada');
}

function showLoginScreen(errorMsg) {
    const overlay = document.getElementById('loginOverlay');
    const dashboard = document.querySelector('.dashboard');
    if (overlay) overlay.style.display = 'flex';
    if (dashboard) dashboard.style.display = 'none';
    if (errorMsg) showLoginError(errorMsg);
}

function hideLoginScreen() {
    const overlay = document.getElementById('loginOverlay');
    const dashboard = document.querySelector('.dashboard');
    if (overlay) overlay.style.display = 'none';
    if (dashboard) dashboard.style.display = 'flex';
}

function showLoginError(msg) {
    const errEl = document.getElementById('loginError');
    if (errEl) {
        errEl.textContent = msg || '';
        errEl.style.display = msg ? 'block' : 'none';
    }
}

function applyAccessRestrictions() {
    const level = AUTH_STATE.permissions?.access_level;

    const restrictedHide = ['exportar', 'admin', 'historico', 'regras'];

    if (level === 'restrito') {
        restrictedHide.forEach(view => {
            const item = document.querySelector(`.sidebar-item[data-view="${view}"]`);
            if (item) item.style.display = 'none';
        });

        document.querySelectorAll('.summary-cards').forEach(el => el.style.display = 'none');
        document.querySelectorAll('.alert-banner').forEach(el => el.style.display = 'none');

        const adminBtns = document.querySelectorAll('.header-actions .btn');
        adminBtns.forEach(btn => {
            const txt = (btn.textContent || '').toLowerCase();
            if (txt.includes('adicionar') || txt.includes('regra') || txt.includes('exportar')) {
                btn.style.display = 'none';
            }
        });

        window.__restrictedEmployeeId = AUTH_STATE.permissions.linked_employee_id;
    } else {
        restrictedHide.forEach(view => {
            const item = document.querySelector(`.sidebar-item[data-view="${view}"]`);
            if (item) item.style.display = '';
        });
        document.querySelectorAll('.summary-cards').forEach(el => el.style.display = '');
        document.querySelectorAll('.header-actions .btn').forEach(btn => btn.style.display = '');

        window.__restrictedEmployeeId = null;
    }

    if (typeof renderTable === 'function') {
        try { renderTable(); } catch (e) { /* ignore */ }
    }
}

function updateAccountInfo() {
    if (!AUTH_STATE.user || !AUTH_STATE.permissions) return;

    const fullName = AUTH_STATE.permissions.full_name || AUTH_STATE.user.email || '?';
    const initials = fullName
        .split(' ')
        .map(p => p[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase();

    const avatarEl = document.getElementById('accountAvatar');
    const nameEl = document.getElementById('accountName');
    const emailEl = document.getElementById('accountEmail');
    const levelEl = document.getElementById('accountLevel');

    if (avatarEl) avatarEl.textContent = initials;
    if (nameEl) nameEl.textContent = AUTH_STATE.permissions.full_name || '—';
    if (emailEl) emailEl.textContent = AUTH_STATE.user.email;
    if (levelEl) {
        levelEl.textContent = AUTH_STATE.permissions.access_level === 'total'
            ? '🟢 Visão Total'
            : '🟠 Visão Restrita';
        levelEl.className = 'account-level ' + AUTH_STATE.permissions.access_level;
    }
}

/* ===== ADMIN: GERENCIAMENTO DE USUÁRIOS ===== */

async function loadAdminUsers() {
    const tbody = document.getElementById('adminUsersBody');
    if (!tbody) return;

    const { data: users, error } = await window.supabaseClient
        .from('user_permissions')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 24px; color: var(--danger);">Erro: ${error.message}</td></tr>`;
        return;
    }

    if (!users || users.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 24px; color: var(--text-muted);">Nenhum usuário cadastrado</td></tr>`;
        return;
    }

    let employeesMap = {};
    if (window.supabaseClient) {
        try {
            const { data: emps } = await window.supabaseClient.from('employees').select('id, name');
            if (emps) employeesMap = Object.fromEntries(emps.map(e => [e.id, e.name]));
        } catch (e) { /* ignore */ }
    }

    tbody.innerHTML = users.map(u => {
        const levelBadge = u.access_level === 'total'
            ? '<span class="access-badge total">🟢 Total</span>'
            : '<span class="access-badge restrito">🟠 Restrito</span>';
        const linkedName = u.linked_employee_id ? (employeesMap[u.linked_employee_id] || '—') : '—';
        const created = u.created_at ? new Date(u.created_at).toLocaleDateString('pt-BR') : '—';
        const isCurrentUser = AUTH_STATE.user && u.user_id === AUTH_STATE.user.id;

        return `
            <tr>
                <td><strong>${u.full_name || '—'}</strong>${isCurrentUser ? ' <span style="color: var(--accent-primary); font-size: 0.75rem;">(você)</span>' : ''}</td>
                <td>${u.email || '—'}</td>
                <td>${levelBadge}</td>
                <td>${linkedName}</td>
                <td>${created}</td>
                <td>
                    <div class="action-btns">
                        <button class="btn-icon btn-edit" onclick="editUserAccess('${u.id}')" title="Editar">✏️</button>
                        ${isCurrentUser ? '' : `<button class="btn-icon btn-delete" onclick="deleteUserAccess('${u.id}', '${u.user_id}', '${u.email}')" title="Remover">🗑️</button>`}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function loadEmployeesForAdminSelect() {
    const select = document.getElementById('newUserEmployee');
    if (!select) return;
    await loadEmployeesIntoSelect(select);
}

async function createUserAccess(event) {
    if (event) event.preventDefault();

    const name = document.getElementById('newUserName').value.trim();
    const email = document.getElementById('newUserEmail').value.trim();
    const password = document.getElementById('newUserPassword').value;
    const linkedEmployeeId = document.getElementById('newUserEmployee').value || null;
    const levelEl = document.querySelector('input[name="newUserLevel"]:checked');
    const level = levelEl ? levelEl.value : 'restrito';

    if (level === 'restrito' && !linkedEmployeeId) {
        if (typeof showToast === 'function') showToast('⚠️ Visão Restrita exige um colaborador vinculado');
        return;
    }

    const { data: { session: currentSession } } = await window.supabaseClient.auth.getSession();
    if (!currentSession) {
        if (typeof showToast === 'function') showToast('❌ Sessão expirada');
        return;
    }

    // Criar usuário via Edge Function (sem rate limit, sem alterar sessão)
    let newUserId = null;
    try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/create-user`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentSession.access_token}`
            },
            body: JSON.stringify({ email, password })
        });

        const body = await res.json();

        if (!res.ok) {
            const msg = body.error || 'Erro ao criar usuário';
            if (typeof showToast === 'function') showToast('❌ ' + msg);
            return;
        }

        newUserId = body.id;
    } catch (err) {
        if (typeof showToast === 'function') showToast('❌ Erro de rede ao criar usuário');
        return;
    }

    if (!newUserId) {
        if (typeof showToast === 'function') showToast('❌ Não foi possível obter o ID do novo usuário');
        return;
    }

    // Confirmar e-mail automaticamente (via função SQL com SECURITY DEFINER)
    const { error: confirmError } = await window.supabaseClient
        .rpc('confirm_user_email', { target_user_id: newUserId });

    if (confirmError) {
        console.warn('Não foi possível confirmar e-mail automaticamente:', confirmError.message);
        if (typeof showToast === 'function') {
            showToast('⚠️ Usuário criado, mas confirme o e-mail manualmente no painel Supabase → Authentication → Users');
        }
    }

    const { error: insertError } = await window.supabaseClient
        .from('user_permissions')
        .insert([{
            user_id: newUserId,
            full_name: name,
            email: email,
            access_level: level,
            linked_employee_id: linkedEmployeeId
        }]);

    if (insertError) {
        if (typeof showToast === 'function') showToast('❌ ' + insertError.message);
        return;
    }

    if (typeof showToast === 'function') showToast('✅ Acesso criado para ' + email);

    if (event && event.target && typeof event.target.reset === 'function') {
        event.target.reset();
    }

    loadAdminUsers();
}

async function editUserAccess(permissionId) {
    const { data: perm, error } = await window.supabaseClient
        .from('user_permissions')
        .select('*')
        .eq('id', permissionId)
        .maybeSingle();

    if (error || !perm) {
        if (typeof showToast === 'function') showToast('❌ Usuário não encontrado');
        return;
    }

    document.getElementById('editUserPermissionId').value = perm.id;
    document.getElementById('editUserName').value = perm.full_name || '';
    document.getElementById('editUserEmail').value = perm.email || '';

    const levelRadio = document.querySelector(`input[name="editUserLevel"][value="${perm.access_level}"]`);
    if (levelRadio) levelRadio.checked = true;

    const employeeSelect = document.getElementById('editUserEmployee');
    if (employeeSelect) {
        await loadEmployeesIntoSelect(employeeSelect);
        employeeSelect.value = perm.linked_employee_id || '';
    }

    document.getElementById('editUserModal').classList.add('active');
}

function closeEditUserModal() {
    document.getElementById('editUserModal').classList.remove('active');
}

async function loadEmployeesIntoSelect(selectEl) {
    if (!selectEl || !window.supabaseClient) return;

    try {
        const { data: emps } = await window.supabaseClient
            .from('employees')
            .select('id, name')
            .order('name', { ascending: true });

        if (!emps) return;

        const currentValue = selectEl.value;
        const opts = ['<option value="">Nenhum (acesso geral)</option>'];
        emps.forEach(e => {
            opts.push(`<option value="${e.id}">${e.name}</option>`);
        });
        selectEl.innerHTML = opts.join('');
        selectEl.value = currentValue;
    } catch (e) {
        console.warn('Erro ao carregar colaboradores:', e);
    }
}

async function saveUserAccess(event) {
    if (event) event.preventDefault();

    const permissionId = document.getElementById('editUserPermissionId').value;
    const fullName = document.getElementById('editUserName').value.trim();
    const levelEl = document.querySelector('input[name="editUserLevel"]:checked');
    const accessLevel = levelEl ? levelEl.value : null;
    const linkedEmployeeId = document.getElementById('editUserEmployee').value || null;

    if (!fullName || !accessLevel) {
        if (typeof showToast === 'function') showToast('⚠️ Preencha todos os campos obrigatórios');
        return;
    }

    if (accessLevel === 'restrito' && !linkedEmployeeId) {
        if (typeof showToast === 'function') showToast('⚠️ Visão Restrita exige um colaborador vinculado');
        return;
    }

    const { error } = await window.supabaseClient
        .from('user_permissions')
        .update({
            full_name: fullName,
            access_level: accessLevel,
            linked_employee_id: linkedEmployeeId,
            updated_at: new Date().toISOString()
        })
        .eq('id', permissionId);

    if (error) {
        if (typeof showToast === 'function') showToast('❌ ' + error.message);
        return;
    }

    if (typeof showToast === 'function') showToast('✅ Acesso atualizado');
    closeEditUserModal();
    loadAdminUsers();
}

async function deleteUserAccess(permissionId, userId, email) {
    if (!confirm(`Remover acesso de "${email}"?\n\nEsta ação remove o usuário completamente do sistema.`)) return;

    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) {
        if (typeof showToast === 'function') showToast('❌ Sessão expirada');
        return;
    }

    if (typeof showToast === 'function') showToast('⏳ Removendo usuário...');

    try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-user`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({ user_id: userId })
        });

        const body = await res.json();

        if (!res.ok) {
            // Se a Edge Function falhou, remove pelo menos da tabela de permissões
            await window.supabaseClient.from('user_permissions').delete().eq('id', permissionId);
            if (typeof showToast === 'function') showToast('⚠️ Permissão removida, mas o usuário pode ainda existir no Auth');
            loadAdminUsers();
            return;
        }

        // CASCADE deleta user_permissions automaticamente, mas força reload
        if (typeof showToast === 'function') showToast('✅ Usuário removido completamente');
        loadAdminUsers();

    } catch (err) {
        if (typeof showToast === 'function') showToast('❌ Erro de rede');
    }
}

async function manualSync() {
    if (typeof loadMonthFromSupabase !== 'function' || typeof currentMonth === 'undefined') {
        if (typeof showToast === 'function') showToast('❌ Função de sync indisponível');
        return;
    }

    if (typeof showToast === 'function') showToast('⏳ Sincronizando...');
    try {
        await loadMonthFromSupabase(currentMonth);
        if (typeof renderTable === 'function') renderTable();
        if (typeof showToast === 'function') showToast('✅ Dados sincronizados');
    } catch (e) {
        if (typeof showToast === 'function') showToast('❌ Erro: ' + e.message);
    }
}

window.addEventListener('load', () => {
    setTimeout(() => {
        checkAuthAndPermissions().catch(err => {
            console.error('Erro no checkAuth:', err);
            showLoginScreen('Erro ao verificar autenticação');
        });
    }, 500);
});
