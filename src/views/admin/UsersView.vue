<template>
  <div class="page page-wide admin-page">
    <div class="page-header">
      <div>
        <div class="page-eyebrow">A-001 · ACCESS CONTROL</div>
        <h1 class="page-title">用户与权限</h1>
        <p class="page-subtitle">管理普通用户、管理员与审计记录；唯一超级管理员规则始终由后端约束。</p>
      </div>
    </div>

    <el-tabs v-model="tab" @tab-change="loadActive">
      <el-tab-pane label="用户" name="users">
        <section class="panel">
          <div class="panel-header">
            <div><h3>用户账号</h3><p>查看身份、组织和启用状态。分页仅在前端展示层完成，不改变接口。</p></div>
          </div>
          <div class="toolbar filter-bar">
            <el-input v-model="keyword" placeholder="搜索用户" clearable style="width:220px" @keyup.enter="loadUsers" />
            <el-button @click="loadUsers">查询</el-button>
            <el-button type="primary" @click="userVisible=true">创建普通用户</el-button>
          </div>
          <div style="overflow-x:auto">
            <el-table :data="pagedUsers">
              <el-table-column prop="display_name" label="姓名" min-width="130" />
              <el-table-column prop="username" label="用户名" min-width="130" />
              <el-table-column prop="org_id" label="组织 ID" min-width="140" />
              <el-table-column prop="status" label="状态" width="110" />
              <el-table-column prop="role" label="角色" width="120" />
              <el-table-column label="操作" min-width="190" fixed="right">
                <template #default="scope">
                  <el-button link @click="toggleUser(scope.row)">{{ scope.row.status==='ENABLED' ? '禁用' : '启用' }}</el-button>
                  <el-button v-if="auth.isSuperAdmin && scope.row.role==='USER'" link type="primary" @click="promote(scope.row)">提升管理员</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
          <div class="table-pagination">
            <el-pagination
              v-model:current-page="currentPage"
              v-model:page-size="pageSize"
              background
              layout="total, sizes, prev, pager, next"
              :page-sizes="[5, 10, 20, 50]"
              :total="users.length"
            />
          </div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="管理员/超管" name="admins">
        <section class="panel">
          <div class="panel-header"><div><h3>管理员账号</h3><p>超级管理员专属操作继续受原权限条件控制。</p></div></div>
          <div style="overflow-x:auto">
            <el-table :data="admins">
              <el-table-column prop="display_name" label="姓名" min-width="150" />
              <el-table-column prop="role" label="角色" width="140" />
              <el-table-column label="组织范围" min-width="220"><template #default="scope">{{ scope.row.org_ids?.join('、') || '全局/未配置' }}</template></el-table-column>
              <el-table-column label="操作" min-width="250" fixed="right">
                <template #default="scope">
                  <el-button v-if="auth.isSuperAdmin && scope.row.role==='ADMIN'" link @click="editScope(scope.row)">配置范围</el-button>
                  <el-button v-if="auth.isSuperAdmin && scope.row.role==='ADMIN'" link type="danger" @click="demote(scope.row)">降为用户</el-button>
                  <el-button v-if="auth.isSuperAdmin && scope.row.role==='ADMIN'" link type="primary" @click="openTransfer(scope.row)">转移超管</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </section>
      </el-tab-pane>

      <el-tab-pane label="审计" name="audit">
        <section class="panel">
          <div class="panel-header"><div><h3>审计日志</h3><p>按操作者、动作、目标和时间查看变更记录。</p></div></div>
          <div class="toolbar filter-bar">
            <el-input v-model="auditKeyword" placeholder="动作" style="width:220px" @keyup.enter="loadAudit" />
            <el-button @click="loadAudit">查询</el-button>
            <el-button @click="exportAudit">导出</el-button>
          </div>
          <div style="overflow-x:auto">
            <el-table :data="audits">
              <el-table-column prop="actor_id" label="操作者" min-width="150" />
              <el-table-column prop="action" label="动作" min-width="150" />
              <el-table-column prop="target_type" label="目标类型" min-width="130" />
              <el-table-column prop="target_id" label="目标 ID" min-width="160" />
              <el-table-column label="时间" width="180"><template #default="scope">{{ fmtDateTime(scope.row.created_at) }}</template></el-table-column>
            </el-table>
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="userVisible" title="创建普通用户" width="520px">
      <el-form label-width="90px">
        <el-form-item label="用户名"><el-input v-model="userForm.username" /></el-form-item>
        <el-form-item label="初始密码"><el-input v-model="userForm.password" type="password" /></el-form-item>
        <el-form-item label="姓名"><el-input v-model="userForm.display_name" /></el-form-item>
        <el-form-item label="组织 ID"><el-input v-model="userForm.org_id" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="userVisible=false">取消</el-button><el-button type="primary" @click="createUser">创建用户</el-button></template>
    </el-dialog>

    <el-dialog v-model="scopeVisible" title="管理员组织范围" width="520px">
      <el-input v-model="scopeText" placeholder="多个组织 ID 用逗号分隔" />
      <template #footer><el-button @click="scopeVisible=false">取消</el-button><el-button type="primary" @click="saveScope">保存范围</el-button></template>
    </el-dialog>

    <el-dialog v-model="transferVisible" title="转移唯一超级管理员" width="540px">
      <el-alert type="error" title="成功后当前超管降为管理员，目标管理员成为唯一超管。" :closable="false" />
      <el-form label-width="100px" style="margin-top:14px">
        <el-form-item label="目标">{{ targetAdmin?.display_name }}</el-form-item>
        <el-form-item label="当前密码"><el-input v-model="transferForm.current_password" type="password" /></el-form-item>
        <el-form-item label="原因"><el-input v-model="transferForm.reason" type="textarea" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="transferVisible=false">取消</el-button><el-button type="danger" @click="transfer">确认转移</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { adminApi } from '@/api/admin'
import { useAuthStore } from '@/stores/auth'
import type { AdminAccount, AdminUser, AuditLog } from '@/types'
import { fmtDateTime } from '@/utils/format'

const auth = useAuthStore()
const tab = ref('users')
const users = ref<AdminUser[]>([])
const admins = ref<AdminAccount[]>([])
const audits = ref<AuditLog[]>([])
const keyword = ref('')
const auditKeyword = ref('')
const currentPage = ref(1)
const pageSize = ref(10)
const userVisible = ref(false)
const userForm = ref({ username:'carol', password:'123456', display_name:'Carol', org_id:'org_dev' })
const scopeVisible = ref(false)
const targetAdmin = ref<AdminAccount | null>(null)
const scopeText = ref('')
const transferVisible = ref(false)
const transferForm = ref({ current_password:'123456', reason:'测试交接' })

const pagedUsers = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return users.value.slice(start, start + pageSize.value)
})

watch(pageSize, () => { currentPage.value = 1 })
watch(() => users.value.length, total => {
  const maxPage = Math.max(1, Math.ceil(total / pageSize.value))
  if (currentPage.value > maxPage) currentPage.value = maxPage
})

async function loadUsers() {
  const allUsers:AdminUser[] = []
  let cursor:string | undefined
  do {
    const page = await adminApi.users({ keyword:keyword.value || undefined, limit:100, cursor })
    allUsers.push(...page.items)
    cursor = page.next_cursor || undefined
  } while (cursor)
  users.value = allUsers
  currentPage.value = 1
}
async function loadAdmins() {
  if (auth.isSuperAdmin) admins.value = (await adminApi.admins({ limit:100 })).items
}
async function loadAudit() {
  audits.value = (await adminApi.auditLogs({ action:auditKeyword.value || undefined, limit:100 })).items
}
async function loadActive() {
  if (tab.value === 'users') await loadUsers()
  else if (tab.value === 'admins') await loadAdmins()
  else await loadAudit()
}
async function createUser() {
  await adminApi.createUser({ ...userForm.value, org_id:userForm.value.org_id || null })
  userVisible.value = false
  await loadUsers()
}
async function toggleUser(user: AdminUser) {
  await adminApi.updateUserStatus(user.id, user.status === 'ENABLED' ? 'DISABLED' : 'ENABLED')
  await loadUsers()
}
async function promote(user: AdminUser) {
  await adminApi.promoteAdmin({ user_id:user.id, org_ids:user.org_id ? [user.org_id] : [] })
  await Promise.all([loadUsers(), loadAdmins()])
}
function editScope(account: AdminAccount) {
  targetAdmin.value = account
  scopeText.value = (account.org_ids || []).join(',')
  scopeVisible.value = true
}
async function saveScope() {
  if (!targetAdmin.value) return
  await adminApi.updateAdminScopes(targetAdmin.value.id, scopeText.value.split(',').map(value => value.trim()).filter(Boolean))
  scopeVisible.value = false
  await loadAdmins()
}
async function demote(account: AdminAccount) {
  await ElMessageBox.confirm(`确认将 ${account.display_name} 降为用户？`, '降级')
  await adminApi.demoteAdmin(account.id)
  await loadAdmins()
}
function openTransfer(account: AdminAccount) {
  targetAdmin.value = account
  transferVisible.value = true
}
async function transfer() {
  if (!targetAdmin.value) return
  await adminApi.transferSuperAdmin({ target_admin_user_id:targetAdmin.value.id, ...transferForm.value })
  ElMessage.success('超管已转移，请重新登录')
}
async function exportAudit() {
  const result = await adminApi.exportAuditLogs({ start_date:'2026-07-01', end_date:'2026-07-31', actor_id:null })
  ElMessage.success(`导出任务：${result.export_id}`)
}

onMounted(() => Promise.all([loadUsers(), loadAudit(), loadAdmins()]))
</script>

<style scoped>
.table-pagination{display:flex;justify-content:flex-end;padding-top:16px}
@media(max-width:767px){.table-pagination{justify-content:flex-start;overflow-x:auto;padding-bottom:4px}}
</style>
