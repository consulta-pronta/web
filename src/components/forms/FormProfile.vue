<script setup lang="ts">
import BaseInput from '@/components/bases/BaseInput.vue'
import BaseSelect from '@/components/bases/BaseSelect.vue'
import BaseButton from '@/components/bases/BaseButton.vue'
import { useAuthStore } from '@/stores/authStore'
import { type ButtonState } from '@/components/bases/BaseButton.vue'
import { ref } from 'vue'
import User from '@/database/user.model'
import { formatToPhone } from 'brazilian-values'
import { bloodTypes, genderTypes, federalUnits } from '@/utils'
import Patient from '@/database/patient.model'
import Professional from '@/database/professional.model'
import { useToast } from 'vue-toastification'

interface Props {
	type?: "personal" | "contacts" | "health" | "professional" | "name"
}

const props = withDefaults(defineProps<Props>(), {
	type: "personal"
})

const authStore = useAuthStore()
const toast = useToast()

const name = ref('')
const social_name = ref('')
const birth_date = ref('')
const address = ref('')
//const email = ref('')
//const phone = ref('')
const contactEmail = ref('')
const sms = ref('')
const whatsapp = ref('')
const telegram = ref('')
const cleanPhone = (value: string) => value.replace(/[\(\)\-\s]/g, "")
const formatPhone = (value?: string) => (value ? formatToPhone(value) : '')
const height = ref('')
const weight = ref('')
const gender = ref('')
const blood_type = ref('')
const crm = ref('')
const uf = ref('')
const specialty = ref('')
const operation_area = ref('')
const buttonState = ref<ButtonState>("enabled")

const emit = defineEmits(["handled-submit"])

const submitForm = async () => {
	buttonState.value = "sync"

	try {
		await authStore.onReady(async (user) => {
			if (!(user instanceof User)) {
				throw new Error("Este tipo de usuário não possui meios de contato editáveis.")
			}
			if (props.type === 'contacts') { const contacts = { email: contactEmail.value.trim(), sms: cleanPhone(sms.value), whatsapp: cleanPhone(whatsapp.value),telegram: cleanPhone(telegram.value),}
				await User.update(user.id, {
					contacts,
					phone: contacts.sms || contacts.whatsapp || contacts.telegram || user.phone,
				})
			} else if (props.type === 'health'){
				await Patient.update(user.id, { patient_data: { blood_type: blood_type.value, height: height.value, weight: weight.value } })
			} else if (props.type === 'personal') {
				await User.update(user.id, { birth_date: birth_date.value, address: address.value, gender: gender.value })
			} else if (props.type === 'name') {
				await User.update(user.id, { name: name.value, social_name: social_name.value })
			} else if (props.type === 'professional') {
				await Professional.update(user.id, { professional_data: { crm: crm.value, uf: uf.value, specialty: specialty.value, operation_area: operation_area.value } })
			}
		})
		toast.success("Dados atualizados com sucesso.")
		emit("handled-submit")
	} catch (error) {
		console.error("Failed to update profile.", error)
		toast.error("Não foi possível atualizar os dados.")
	} finally {
		buttonState.value = "enabled"
	}
}

const reset = async () => {
	await authStore.onReady(async (user) => {
		if (user instanceof User) {
			name.value = user.name
			social_name.value = user.social_name
			birth_date.value = user.birth_date
			address.value = user.address
			//email.value = user.email
			//phone.value = formatToPhone(user.phone)
			contactEmail.value = user.contacts?.email ?? ''
			sms.value = formatPhone(user.contacts?.sms)
			whatsapp.value = formatPhone(user.contacts?.whatsapp)
			telegram.value = formatPhone(user.contacts?.telegram)
			gender.value = user.gender
		}
		if (user instanceof Patient) {
			blood_type.value = user.patient_data?.blood_type ? user.patient_data.blood_type : ''
			height.value = user.patient_data?.height ? user.patient_data.height.toString() : ''
			weight.value = user.patient_data?.weight ? user.patient_data.weight.toString() : ''
		}
		if (user instanceof Professional) {
			crm.value = user.professional_data?.crm ? user.professional_data.crm : ''
			uf.value = user.professional_data?.uf ? user.professional_data.uf : ''
			specialty.value = user.professional_data?.specialty ? user.professional_data.specialty : ''
			operation_area.value = user.professional_data?.operation_area ? user.professional_data.operation_area : ''
		}
	})
}

defineExpose({ reset })

reset()
</script>

<template>
	<form v-if="type === 'personal'" @submit.prevent="submitForm()" class="flex flex-col gap-4 z-48">
		<label>
			<p>Data de nascimento</p>
			<BaseInput
				type="date"
				theme="light"
				v-model="birth_date"
				required
			/>
		</label>

		<label>
			<p>Endereço</p>
			<BaseInput
				type="text"
				placeholder="Digite seu endereço"
				theme="light"
				v-model="address"
				required
			/>
		</label>

		<label>
			<p>Gênero</p>
			<BaseSelect
				default-value="Identidade de gênero"
				icon="transgender"
				v-model="gender"
			>
				<template v-for="tipo in genderTypes" :key="tipo">
					<option :value="tipo">{{ tipo }}</option>
				</template>
			</BaseSelect>
		</label>

		<BaseButton type="submit" theme="accent" class="m-auto px-10" :state="buttonState">
			Confirmar
		</BaseButton>
	</form>

	<form v-if="type === 'contacts'" @submit.prevent="submitForm()" class="flex flex-col gap-4 z-48">
		<label>
			<p>E-mail</p>
			<BaseInput
				type="email"
				placeholder="Digite seu endereço de e-mail"
				theme="light"
				v-model="contactEmail"
			/>
		</label>

		<label>
			<p>SMS</p>
			<BaseInput
				type="tel"
				placeholder="Digite seu número para SMS"
				theme="light"
				v-model="sms"
			/>
		</label>

		<label>
			<p>Whatsapp</p>
			<BaseInput
				type="tel"
				placeholder="Digite seu número do Whatsapp"
				theme="light"
				v-model="whatsapp"
			/>
		</label>

		<label>
			<p>Telegram</p>
			<BaseInput
				type="tel"
				placeholder="Digite seu número do Telegram"
				theme="light"
				v-model="telegram"
			/>
		</label>

		<BaseButton type="submit" theme="accent" class="m-auto px-10" :state="buttonState">
			Confirmar
		</BaseButton>
	</form>

		<form v-if="type === 'health'" @submit.prevent="submitForm()" class="flex flex-col gap-4 z-48">
			<label>
				<p>Peso</p>
				<BaseInput
					type="text"
					placeholder="Peso em quilogramas"
					theme="light"
					v-model="weight"
					required
				/>
			</label>

			<label>
				<p>Altura</p>
				<BaseInput
					type="text"
					placeholder="Altura em centímetros"
					theme="light"
					v-model="height"
					required
				/>
			</label>

			<label>
				<p>Típo sanguíneo</p>
				<BaseSelect
					default-value="Tipo Sanguíneo"
					icon="bloodtype"
					theme="light"
					v-model="blood_type"
					required
				>
					<template v-for="tipo in bloodTypes" :key="tipo">
						<option :value="tipo">{{ tipo }}</option>
					</template>
				</BaseSelect>
			</label>

			<BaseButton type="submit" theme="accent" class="m-auto px-10" :state="buttonState">
				Confirmar
			</BaseButton>
		</form>

	<form v-if="type === 'professional'" @submit.prevent="submitForm()" class="flex flex-col gap-4 z-48">
		<label class="w-full flex flex-row gap-3">
			<div class="w-full">
				<p>CRM</p>
				<BaseInput
					type="text"
					placeholder="Digite seu CRM"
					v-model="crm"
					theme="light"
					required
				/>
			</div>
			<div>
				<p>UF</p>
				<BaseSelect
					default-value="UF"
					required
					class="w-20"
					v-model="uf"
				>
					<template v-for="federalUnit in federalUnits" :key="federalUnit">
						<option :value="federalUnit">{{ federalUnit }}</option>
					</template>
				</BaseSelect>
			</div>
		</label>

		<label>
			<p>Especialidade</p>
			<BaseInput
				type="text"
				placeholder="Digite sua especialidade"
				v-model="specialty"
				theme="light"
				required
			/>
		</label>

		<label>
			<p>Local</p>
			<BaseInput
				type="text"
				placeholder="Digite seu local de atendimento"
				v-model="operation_area"
				theme="light"
				required
			/>
		</label>

		<BaseButton type="submit" theme="accent" class="m-auto px-10" :state="buttonState">
			Confirmar
		</BaseButton>
	</form>

	<form v-if="type === 'name'" @submit.prevent="submitForm()" class="flex flex-col gap-4 z-48">
		<label>
			<p>Nome</p>
			<BaseInput
				type="text"
				placeholder="Digite seu nome"
				v-model="name"
				theme="light"
				required
			/>
		</label>

		<label>
			<p>Nome Social (opcional)</p>
			<BaseInput
				type="text"
				placeholder="Digite seu nome social"
				v-model="social_name"
				theme="light"
			/>
		</label>

		<BaseButton type="submit" theme="accent" class="m-auto px-10" :state="buttonState">
			Confirmar
		</BaseButton>
	</form>
</template>
