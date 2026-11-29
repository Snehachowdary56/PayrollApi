<script setup>
import { computed, ref } from 'vue';
import { employees, timesheets, period } from './data.js';
import { calculatePayStub, weeklyHours, RULES } from './payroll.js';

const department = ref('');
const selectedId = ref(null);

const departments = [...new Set(employees.map((e) => e.department))].sort();
const visible = computed(() => employees.filter((e) => !department.value || e.department === department.value));
const selected = computed(() => employees.find((e) => e.id === selectedId.value) ?? null);
const stub = computed(() => selected.value
  ? calculatePayStub(selected.value.rate, timesheets[selected.value.id], period.from, period.to) : null);
const weeks = computed(() => selected.value ? weeklyHours(timesheets[selected.value.id], period.from, period.to) : []);

function onSelect(event) { selectedId.value = event.detail.id; }
</script>

<template>
  <main>
    <h1>Payroll: Vue.js with Web Components</h1>
    <p class="note">Demo data. Pay period {{ period.from }} to {{ period.to }}; overtime above {{ RULES.weeklyOvertimeThreshold }} hours a week.</p>
    <label>Department
      <select v-model="department" data-testid="department">
        <option value="">All</option>
        <option v-for="d in departments" :key="d" :value="d">{{ d }}</option>
      </select>
    </label>
    <div class="layout">
      <section aria-label="Employees" class="list" @select="onSelect">
        <employee-card v-for="e in visible" :key="e.id" :employee-id="e.id" :name="e.name"
                       :department="e.department" :rate="e.rate" :selected="e.id === selectedId ? '' : null" />
      </section>
      <section aria-label="Pay" class="pay">
        <pay-stub-card :stub.prop="stub" />
        <hours-bar v-for="w in weeks" :key="w.week" :week="w.week" :hours="w.hours" :threshold="RULES.weeklyOvertimeThreshold" />
      </section>
    </div>
  </main>
</template>

<style>
body { font-family: system-ui, Arial, sans-serif; margin: 0; color: #1d2433; }
main { max-width: 900px; margin: 0 auto; padding: 24px; }
.note { color: #555; }
.layout { display: grid; grid-template-columns: 280px 1fr; gap: 20px; margin-top: 16px; }
.list { display: grid; gap: 8px; align-content: start; }
.pay { display: grid; gap: 10px; align-content: start; }
select { margin-left: 8px; padding: 6px; }
@media (max-width: 700px) { .layout { grid-template-columns: 1fr; } }
</style>
