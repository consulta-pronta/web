<script setup lang="ts">
import BaseInput from "@/components/bases/BaseInput.vue"
import BaseButton from "@/components/bases/BaseButton.vue"
import MedicationRow from "@/components/MedicationRow.vue"
import MedicationDetailSideSheet from "@/components/MedicationDetailSideSheet.vue"
import { ref, watch, onMounted, onUnmounted, computed } from "vue"
import { useAuthStore } from "@/stores/authStore"
import Medication from "@/database/medication.model"
import PageWrapper from "@/components/wrappers/PageWrapper.vue"
import HeaderWrapper from "@/components/wrappers/HeaderWrapper.vue"
import DefaultContentWrapper from "@/components/wrappers/DefaultContentWrapper.vue"
import BaseTable from "@/components/bases/BaseTable.vue"
import BaseDialog from "@/components/bases/BaseDialog.vue"
import FormAddMedication from "@/components/forms/FormAddMedication.vue"
import { searchDocuments } from "@/utils"
import { useToast } from "vue-toastification"

const authStore = useAuthStore()
const toast = useToast()

const registerFormVisible = ref(false)
const updateFormVisible = ref(false)
const selectedMedication = ref<Medication | null>(null)
const detailMedication = ref<Medication | null>(null)
const detailSheetVisible = ref(false)
const medications = ref<Medication[]>([])
const loading = ref(true)
const searchQuery = ref("")

const filteredMedications = computed(() =>
	searchDocuments(medications.value, searchQuery.value) as Medication[]
)

const selectedDate = ref(
	(() => {
		const today = new Date()

		return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
	})()
)
const currentTime = ref(Date.now())
let clockTimer: number | undefined

let unsubscribe: (() => void) | null = null

watch(
	() => authStore.user?.uid,
	(userId) => {
		unsubscribe?.()
		unsubscribe = null
		loading.value = true

		if (!userId) {
			medications.value = []
			loading.value = false
			return
		}

		unsubscribe = Medication.listen(
			(list) => {
				medications.value = list
				loading.value = false
			},
			{ scope: { userId } },
			(error) => {
				console.error("Failed to load medications:", error)
				toast.error("Não foi possível carregar os medicamentos.")
				loading.value = false
			},
		)
	},
	{ immediate: true },
)

onMounted(() => {
	clockTimer = window.setInterval(() => {
		currentTime.value = Date.now()
	}, 30_000)
})

onUnmounted(() => {
	clearInterval(clockTimer)
	unsubscribe?.()
})

const toggleDose = async (medication: Medication, doseKey: string, taken: boolean) => {
	authStore.onReady(async (guy) => {
		try {
			await medication.updateDose(doseKey, taken, { scope: { userId: guy.id } })
			toast.success(taken ? "Dose marcada como tomada." : "Marcação removida.")
		} catch (error) {
			console.error("Failed to update dose status.", error)
			toast.error("Não foi possível atualizar a dose.")
		}
	})
}

const updateMedication = (medication: Medication) => {
	updateFormVisible.value = true
	selectedMedication.value = medication
}

const openMedicationDetails = (medication: Medication) => {
	detailMedication.value = medication
	detailSheetVisible.value = true
}

const deleteMedication = (medication: Medication) => {
	authStore.onReady(async (user) => {
		try {
			await Medication.delete(medication.id, { scope: { userId: user.id } })
			toast.success("Medicamento excluído com sucesso.")
		} catch (error) {
			console.error("Failed to delete medication.", error)
			toast.error("Não foi possível excluir o medicamento.")
		}
	})
}
</script>

<template>
	<PageWrapper>
		<HeaderWrapper title="Meus Medicamentos">
			<div class="flex flex-col md:flex-row gap-2 justify-center *:h-[stretch]">
				<BaseButton
					type="button"
					theme="accent"
					icon="prescriptions"
					@click="registerFormVisible = true"
					class="col-span-3 rounded-2xl"
				>
					<p class="hidden lg:block">Adicionar Medicamento</p>
				</BaseButton>

				<BaseInput
					v-model="searchQuery"
					placeholder="Pesquisar"
					icon="search"
					class="place-self-center w-full md:w-120"
				/>
			</div>
		</HeaderWrapper>

		<DefaultContentWrapper class="grow">
			<div class="w-full overflow-hidden rounded-lg shadow-sm">
				<div class="flex w-full flex-row items-center gap-4 bg-primary px-4 pt-3 text-textLight">
					<label for="medication-schedule-date" class="shrink-0 font-medium">
						Data do cronograma
					</label>
					<input
						id="medication-schedule-date"
						v-model="selectedDate"
						type="date"
						required
						class="min-w-0 rounded-md bg-surface px-3 py-2 text-textDark"
					/>
				</div>
				<BaseTable
					:is-loading="loading"
					:skeleton-rows="5"
					:column-count="6"
					:show-message="!loading && filteredMedications.length === 0"
					message="Nenhum medicamento encontrado"
					class="max-h-[70vh]! rounded-none! shadow-none! scrollbar-auto!"
				>
					<template #header>
						<th class="w-100">Medicamento</th>
						<th class="w-55">Quantidade</th>
						<th class="w-50">Período</th>
						<th class="w-24">Consumo</th>
						<th class="w-24">Próxima dose</th>
						<th class="w-12"></th>
					</template>

					<MedicationRow
						v-for="medication in filteredMedications"
						:key="medication.id"
						:medication="medication"
						:selected-date="selectedDate"
						:user-id="authStore.user?.uid ?? ''"
						:current-time="currentTime"
						@update:dose="toggleDose(medication, $event.key, $event.taken)"
						@open:details="openMedicationDetails"
						@update:medication="updateMedication($event)"
						@delete:medication="deleteMedication($event)"
					/>
				</BaseTable>
			</div>
		</DefaultContentWrapper>

		<MedicationDetailSideSheet
			:medication="detailMedication"
			:visible="detailSheetVisible"
			:selected-date="selectedDate"
			:user-id="authStore.user?.uid ?? ''"
			:current-time="currentTime"
			@close="detailSheetVisible = false"
			@update:dose="toggleDose($event.medication, $event.key, $event.taken)"
		/>

		<BaseDialog
			title="Adicionar Medicamento"
			v-model:visible="registerFormVisible"
		>
			<FormAddMedication @close="registerFormVisible = false" />
		</BaseDialog>

		<BaseDialog
			title="Atualizar Medicamento"
			v-model:visible="updateFormVisible"
		>
			<FormAddMedication @close="updateFormVisible = false" :medication="selectedMedication" />
		</BaseDialog>
	</PageWrapper>
</template>
