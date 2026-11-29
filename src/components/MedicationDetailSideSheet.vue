<script setup lang="ts">
import { computed, ref, watch } from "vue"
import { useToast } from "vue-toastification"

import Medication, {
	getDoseHighlightLabel,
	getHighlightedDoseKey,
} from "@/database/medication.model"
import BaseSideSheet from "@/components/bases/BaseSideSheet.vue"

const props = defineProps<{
	medication: Medication | null
	visible: boolean
	selectedDate: string
	userId: string
	currentTime: number
}>()

const emit = defineEmits<{
	(e: "close"): void
	(e: "update:dose", value: { medication: Medication; key: string; taken: boolean }): void
}>()

const toast = useToast()
const doseStatuses = ref<Record<string, boolean>>({})
const doseLogsLoading = ref(false)
const schedule = computed(() =>
	props.medication?.getSchedule(props.selectedDate, doseStatuses.value) ?? [],
)
const highlightedDoseKey = computed(() =>
	getHighlightedDoseKey(schedule.value, props.currentTime),
)
const hasAmbiguousLegacyMark = computed(
	() =>
		schedule.value.length > 1 &&
		Boolean(props.medication?.hasLegacyDailyMark(props.selectedDate)),
)

watch(
	() =>
		[
			props.visible,
			props.medication?.id,
			props.selectedDate,
			props.userId,
		] as const,
		([visible, medicationId, selectedDate, userId], _previous, onCleanup) => {
			doseStatuses.value = {}
			doseLogsLoading.value = visible && Boolean(userId)
			if (!visible || !medicationId || !userId) return

			const unsubscribe = Medication.listenDoseLogs(
				medicationId,
				selectedDate,
				(statuses) => {
					doseStatuses.value = statuses
					doseLogsLoading.value = false
				},
				{ scope: { userId } },
				(error) => {
					console.error("Failed to load medication dose details:", error)
					toast.error("Não foi possível carregar as doses.")
					doseLogsLoading.value = false
				},
			)
			onCleanup(unsubscribe)
		},
		{ immediate: true },
	)

const formattedDate = computed(() => {
	const date = new Date(`${props.selectedDate}T00:00:00`)
	return Number.isNaN(date.getTime())
		? props.selectedDate
		: date.toLocaleDateString("pt-BR", {
				day: "2-digit",
				month: "long",
				year: "numeric",
			})
})

const onDoseChange = (key: string, event: Event) => {
	if (!props.medication) return
	emit("update:dose", {
		medication: props.medication,
		key,
		taken: (event.target as HTMLInputElement).checked,
	})
}
</script>

<template>
	<div
		v-if="visible"
		class="fixed inset-0 z-40 bg-black/40"
		@click="emit('close')"
	></div>

	<BaseSideSheet
		:title="medication?.name ?? 'Detalhes do medicamento'"
		:visible="visible"
	>
		<template #header-options>
			<button
				type="button"
				class="rounded-full p-2 hover:bg-textLight/10"
				@click="emit('close')"
			>
				<span class="material-symbols-rounded">close</span>
			</button>
		</template>

		<div v-if="medication" class="flex flex-col gap-6 overflow-y-auto">
			<section class="grid grid-cols-2 gap-4 rounded-xl bg-textLight/8 p-4">
				<div>
					<p class="text-sm opacity-70">Dosagem</p>
					<p>{{ medication.getDoseString() }}</p>
				</div>
				<div>
					<p class="text-sm opacity-70">Via</p>
					<p>{{ medication.route }}</p>
				</div>
				<div>
					<p class="text-sm opacity-70">Frequência</p>
					<p>A cada {{ medication.getFrequencyString() }}</p>
				</div>
				<div>
					<p class="text-sm opacity-70">Duração</p>
					<p>{{ medication.duration_days }} dias</p>
				</div>
				<div class="col-span-2">
					<p class="text-sm opacity-70">Período</p>
					<p>{{ medication.getPeriodString() }}</p>
				</div>
			</section>

			<section>
				<h2 class="mb-1 text-xl font-semibold">Doses de {{ formattedDate }}</h2>
				<p class="mb-3 text-sm opacity-70">
					{{ medication.getDoseString() }} por dose
				</p>

				<p v-if="doseLogsLoading" class="opacity-70">Carregando doses...</p>
				<p v-else-if="schedule.length === 0" class="opacity-70">
					Nenhuma dose programada para esta data.
				</p>
				<div v-else class="flex flex-col gap-2 p-1">
					<label
						v-for="dose in schedule"
						:key="dose.key"
						class="flex items-center gap-3 rounded-lg border border-textLight/15 px-4 py-3"
						:class="
							dose.key === highlightedDoseKey 
								? 'border-accent bg-accent/15 ring-1 ring-accent'
								: 'hover:bg-textLight/5'
						"
					>
						<input
							type="checkbox"
							:checked="dose.taken"
							:disabled="doseLogsLoading || !userId"
							@change="onDoseChange(dose.key, $event)"
							class="size-5 accent-accent"
						/>
						<span class="flex-1 font-medium">{{ dose.time }}</span>
						<span
							v-if="dose.key === highlightedDoseKey"
							class="rounded-full bg-accent px-2 py-1 text-xs text-primary"
						>
							{{ getDoseHighlightLabel(dose, currentTime) }}
						</span>
					</label>
				</div>
				<p v-if="hasAmbiguousLegacyMark" class="mt-3 text-sm opacity-70">
					Registro antigo: marcado como tomado, sem horário individual.
				</p>
			</section>

			<section v-if="medication.custom_instructions || medication.notes">
				<h2 class="mb-2 text-xl font-semibold">Orientações</h2>
				<p v-if="medication.custom_instructions" class="whitespace-pre-wrap">
					{{ medication.custom_instructions }}
				</p>
				<p v-if="medication.notes" class="mt-2 whitespace-pre-wrap opacity-80">
					{{ medication.notes }}
				</p>
			</section>

			<p v-if="medication.prescribed_by" class="text-sm opacity-70">
				Prescrito por: {{ medication.prescribed_by }}
			</p>
		</div>
	</BaseSideSheet>
</template>
