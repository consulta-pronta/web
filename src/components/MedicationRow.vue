<script setup lang="ts">
import Medication, {
	getDoseHighlightLabel,
	getHighlightedDoseKey,
} from "@/database/medication.model";
import { capitalize, ref, computed, watch } from "vue";
import Patient from "@/database/patient.model"
import Professional from "@/database/professional.model"
import { useAuthStore } from "@/stores/authStore"
import { ContextMenu, ContextMenuItem, type MenuOptions } from "@imengyu/vue3-context-menu"
import { useToast } from "vue-toastification"

const authStore = useAuthStore()
const toast = useToast()

const props = defineProps<{
	medication: Medication
	selectedDate: string
	userId: string
	currentTime: number
}>()

const currentUser = ref<Patient | Professional | null>(null)
const userType = computed(() => currentUser.value?.user_type)
const doseStatuses = ref<Record<string, boolean>>({})
const doseLogsLoading = ref(false)
const schedule = computed(() => props.medication.getSchedule(props.selectedDate, doseStatuses.value))
const highlightedDoseKey = computed(() =>
	getHighlightedDoseKey(schedule.value, props.currentTime),
)
const nextDose = computed(
	() => schedule.value.find((dose) => dose.key === highlightedDoseKey.value) ?? null,
)
const nextDoseLabel = computed(() =>
	nextDose.value ? getDoseHighlightLabel(nextDose.value, props.currentTime) : "",
)

watch(
	() => [props.medication.id, props.userId, props.selectedDate] as const,
	([medicationId, userId, selectedDate], _previous, onCleanup) => {
		doseStatuses.value = {}
		doseLogsLoading.value = Boolean(userId)
		if (!userId) return

		const unsubscribe = Medication.listenDoseLogs(
			medicationId,
			selectedDate,
			(statuses) => {
				doseStatuses.value = statuses
				doseLogsLoading.value = false
			},
			{ scope: { userId } },
			(error) => {
				console.error("Failed to load dose statuses:", error)
				toast.error("Não foi possível carregar as doses.")
				doseLogsLoading.value = false
			},
		)
		onCleanup(unsubscribe)
	},
	{ immediate: true },
)

const menuShow = ref(false)
const menuOptions = ref<MenuOptions>({
	theme: "cp-light",
	minWidth: 230,
	x: 0,
	y: 0,
})

const openMenu = (e: MouseEvent) => {
	menuShow.value = true
	menuOptions.value.x = e.x
	menuOptions.value.y = e.y
}

const emit = defineEmits<{
	(e: "update:dose", value: { key: string; taken: boolean }): void
	(e: "open:details", value: Medication): void
	(e: "update:medication", value: Medication): void
	(e: "delete:medication", value: Medication): void
}>()

function onDoseChange(key: string, event: Event) {
	emit("update:dose", {
		key,
		taken: (event.target as HTMLInputElement).checked,
	})
}

const updateMedication = () => {
	emit("update:medication", props.medication)
}

const openDetails = () => {
	emit("open:details", props.medication)
}

const deleteMedication = () => {
	emit("delete:medication", props.medication)
}

authStore.onReady(async (user) => {
	if (!(user instanceof Patient || user instanceof Professional)) {
		return
	}
	currentUser.value = user
})
</script>

<template>
	<tr
		class="border-t border-primarydark *:not-first:text-center cursor-pointer hover:bg-primary/8"
		tabindex="0"
		@click="openDetails"
		@keydown.enter.self="openDetails"
		@keydown.space.self.prevent="openDetails"
	>
		<td class="font-medium flex items-center gap-2">
			<span class="material-symbols-rounded">medication</span>
			{{ medication.name }}
		</td>

		<td>{{ medication.getDoseString() }}</td>

		<td>A cada {{ medication.getFrequencyString() }}</td>

		<td>{{ capitalize(medication.route) }}</td>

		<td>
			<div v-if="nextDose" class="flex items-center justify-center gap-2">
				<label class="flex items-center gap-2 cursor-pointer" @click.stop>
					<input
						type="checkbox"
						:checked="nextDose.taken"
						:disabled="doseLogsLoading || !userId"
						@change="onDoseChange(nextDose.key, $event)"
					/>
					<span class="font-medium">{{ nextDose.time }}</span>
				</label>
				<span class="text-xs text-textDark/70">{{ nextDoseLabel }}</span>
			</div>
			<span v-else class="text-sm text-textDark">Sem dose hoje</span>
		</td>

		<td>
			<button v-if="userType === 'patient'"
				type="button"
				class="cursor-pointer flex justify-center items-center size-full text-primaryDark"
				@click.prevent.stop="openMenu($event)"
			>
				<span class="material-symbols-rounded rounded-full p-1 hover:bg-primaryDark/10">
					more_horiz
				</span>
			</button>
		</td>

		<ContextMenu v-model:show="menuShow" :options="menuOptions">
			<ContextMenuItem label="Ver detalhes" @click="openDetails">
				<template #icon>
					<span class="material-symbols-rounded">medication</span>
				</template>
			</ContextMenuItem>
			<ContextMenuItem label="Atualizar medicamento" @click="updateMedication">
				<template #icon>
					<span class="material-symbols-rounded"> edit_square </span>
				</template>
			</ContextMenuItem>
			<ContextMenuItem label="Apagar medicamento" @click="deleteMedication">
				<template #icon>
					<span class="material-symbols-rounded"> delete </span>
				</template>
			</ContextMenuItem>
		</ContextMenu>
	</tr>
</template>

<style lang="css" scoped>
@reference "@/assets/main.css";

input[type="checkbox"] {
	@apply appearance-none size-5 bg-white cursor-pointer border-primary border-2 inline-grid place-content-center rounded
}

input[type="checkbox"]:checked {
	@apply bg-background border-background
}

input[type="checkbox"]:checked::before {
	content: "✓";
	@apply text-accent font-bold text-sm
}
</style>