<script setup lang="ts">
import { ref } from "vue"
import { Timestamp } from "firebase/firestore"

import BaseInput from "@/components/bases/BaseInput.vue"
import BaseButton, { type ButtonState } from "@/components/bases/BaseButton.vue"
import BaseSelect from "@/components/bases/BaseSelect.vue"
import { useAuthStore } from "@/stores/authStore"
import { inputDateToDate } from "@/utils"
import Medication, {
	doseUnitLabels,
	type MedicationRoute,
	type MedicationDoseUnit,
	type MedicationFrequencyUnit,
} from "@/database/medication.model"

defineProps<{
	patients: { id: string; name: string }[]
}>()

const emit = defineEmits<{
	(e: "handled-submit", success: boolean): void
}>()

const MAX_FREQUENCY_HOURS = 72

const authStore = useAuthStore()
const buttonState = ref<ButtonState>("enabled")
const errorMessage = ref("")
const frequencyUnit = ref("hora")

const vias: { value: MedicationRoute; label: string }[] = [
	{ value: "oral", label: "Oral" },
	{ value: "sublingual", label: "Sublingual" },
	{ value: "externo", label: "Externo (tópico)" },
	{ value: "inalatorio", label: "Inalatório" },
	{ value: "retal", label: "Retal" },
	{ value: "oftalmico", label: "Oftálmico" },
]

const doseUnits = Object.entries(doseUnitLabels) as [MedicationDoseUnit, string][]
const frequencyUnits: { value: MedicationFrequencyUnit; label: string }[] = [
	{ value: "minuto", label: "minutos" },
	{ value: "hora", label: "horas" },
	{ value: "dia", label: "dias" },
	{ value: "semana", label: "semanas" },
	{ value: "mes", label: "meses" },
]

const patientId = ref("")
const name = ref("")
const route = ref("")
const doseValue = ref("")
const doseUnit = ref("")
const frequencyValue = ref("")
const frequencyUnit = ref<MedicationFrequencyUnit>("hora")
const startDate = ref("")
const endDate = ref("")
const notes = ref("")

function reset() {
	patientId.value = ""
	name.value = ""
	route.value = ""
	doseValue.value = ""
	doseUnit.value = ""
	frequencyValue.value = ""
	frequencyUnit.value = "hora"
	startDate.value = ""
	endDate.value = ""
	notes.value = ""
	errorMessage.value = ""
}

const frequencyUnits: { value: MedicationFrequencyUnit; label: string }[] = [
	{ value: "minuto", label: "minutos" },
	{ value: "hora", label: "horas" },
	{ value: "dia", label: "dias" },
	{ value: "semana", label: "semanas" },
	{ value: "mes", label: "meses" },
]

async function registrarPrescricao() {
	errorMessage.value = ""

	const professionalId = authStore.user?.uid
	if (!professionalId) {
		errorMessage.value = "Você precisa estar logado."
		return
	}

	const dose = Number(doseValue.value)
	const frequency = Number(frequencyValue.value)

	if (!(dose > 0) || !(frequency > 0)) {
		errorMessage.value = "Dosagem e intervalo precisam ser maiores que zero."
		return
	}

	if (frequencyUnit.value === "hora" && frequency > MAX_FREQUENCY_HOURS) {
		errorMessage.value = `O intervalo máximo é de ${MAX_FREQUENCY_HOURS} horas.`
		return
	}

	const start = inputDateToDate(startDate.value)
	const end = inputDateToDate(endDate.value)
	const duration = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1

	if (!(duration >= 1)) {
		errorMessage.value = "A data final precisa ser igual ou posterior à inicial."
		return
	}

	buttonState.value = "sync"

	try {
		const medication = new Medication(
			"",
			name.value.trim(),
			route.value as MedicationRoute,
			dose,
			doseUnit.value as MedicationDoseUnit,
			frequency,
			frequencyUnit.value as MedicationFrequencyUnit,
			duration,
			Timestamp.fromDate(start),
		)
		medication.notes = notes.value.trim()

		await Medication.prescribe(patientId.value, professionalId, medication)

		reset()
		emit("handled-submit", true)
	} catch (error) {
		console.error("Erro ao prescrever medicamento:", error)
		errorMessage.value =
			"Não foi possível prescrever. Verifique se você tem permissão para este paciente."
		emit("handled-submit", false)
	} finally {
		buttonState.value = "enabled"
	}
}
</script>

<template>
	<form @submit.prevent="registrarPrescricao" class="flex flex-col gap-2 z-38">
		<label>
			<p>Para qual paciente?</p>

			<BaseSelect
				v-model="patientId"
				icon="person"
				theme="light"
				defaultValue="Paciente"
				required
			>
				<template v-for="paciente in patients" :key="paciente.id">
					<option :value="paciente.id">{{ paciente.name }}</option>
				</template>
			</BaseSelect>
		</label>

		<div class="grid grid-cols-2 gap-4">
			<label>
				<p>Qual medicamento?</p>
				<BaseInput
					v-model="name"
					type="text"
					placeholder="Nome do medicamento"
					theme="light"
					required
				/>
			</label>

			<label>
				<p>Qual a via de consumo?</p>

				<BaseSelect
					v-model="route"
					icon="medication"
					theme="light"
					defaultValue="Via de consumo"
					required
				>
					<template v-for="via in vias" :key="via.value">
						<option :value="via.value">Consumo {{ via.label }}</option>
					</template>
				</BaseSelect>
			</label>
		</div>

		<div>
			<p>Qual a dosagem?</p>
			<div class="grid grid-cols-5 gap-4 w-full">
				<BaseInput
					v-model="doseValue"
					type="custom-number"
					number-mode="positive-decimal"
					placeholder="Ex: 500"
					theme="light"
					class="col-span-4"
					required
				/>
				<BaseSelect
					v-model="doseUnit"
					theme="light"
					defaultValue="Unidade"
					class="col-span-1"
					required
				>
					<template v-for="[value, label] in doseUnits" :key="value">
						<option :value="value">{{ label }}</option>
					</template>
				</BaseSelect>
			</div>
		</div>

		<section class="bg-surface rounded-md p-3 text-primaryDark flex flex-col gap-2">
			<label class="flex flex-row gap-2">
				<span class="material-symbols-rounded"> calendar_today </span>
				<p>Período</p>
			</label>

			<div class="w-full grid grid-cols-2 gap-2">
				<p>De:</p>
				<p>Até:</p>

				<BaseInput type="date" theme="dark" required v-model="startDate" />
				<BaseInput type="date" theme="dark" required v-model="endDate" />
			</div>

			<div class="w-full grid grid-cols-2 gap-2">
				<label>
					<p>Intervalo</p>
					<BaseInput
						v-model="frequencyValue"
						type="custom-number"
						number-mode="positive-decimal"
						placeholder="Ex: 6"
						theme="dark"
						required
					/>
				</label>
				<label>
					<p>Medido em</p>
					<BaseSelect v-model="frequencyUnit" theme="dark" required>
						<option
							v-for="item in frequencyUnits"
							:key="item.value"
							:value="item.value"
						>
							{{ item.label }}
						</option>
					</BaseSelect>
				</label>
			</div>
		</div>

		<label>
			<p>Observações</p>
			<BaseInput
				v-model="notes"
				theme="light"
				placeholder="Orientações adicionais, como tomar após as refeições"
			/>
		</label>

		<p v-if="errorMessage" class="text-center text-sm text-error">{{ errorMessage }}</p>

		<BaseButton type="submit" theme="accent" class="m-auto px-10" :state="buttonState">
			Prescrever Medicamento
		</BaseButton>
	</form>
</template>
