<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from "vue"
import { useRouter } from "vue-router"
import AuthPageWrapper from "@/components/wrappers/AuthPageWrapper.vue"
import BaseLogo from "@/components/bases/BaseLogo.vue"
import BaseLink from "@/components/bases/BaseLink.vue"
import BaseButton, { type ButtonState } from "@/components/bases/BaseButton.vue"
import BaseInput, { type BaseInputProps } from "@/components/bases/BaseInput.vue"
import BaseSelect from "@/components/bases/BaseSelect.vue"
import { minContactChannels, useSignUpStore } from "@/stores/signUpStore"
import { bloodTypes, federalUnits, genderTypes, sexTypes, type UserType } from "@/utils"
import PasswordRules from "@/components/cards/PasswordRules.vue"
import BaseSwitch from "@/components/bases/BaseSwitch.vue"
import { useToast } from "vue-toastification"
import whatsappIcon from "@/assets/icons/whatsapp.svg"
import telegramIcon from "@/assets/icons/telegram.svg"


const router = useRouter()
const signUpStore = useSignUpStore()
const toast = useToast()

const currentStep = ref(1)
const buttonState = ref<ButtonState>("enabled")
const showPasswordRules = ref(false)

const form = useTemplateRef("form")

const stepTitle = computed(() => {
	switch (currentStep.value) {
		case 1:
			return "Informações de login"
		case 2:
			return "Informações pessoais"
		case 3:
			return "Informações do perfil"
		default:
			return "Formas de contato"
	}
})

const contactOptions = [
	{ key: "email", label: "Email", type: "email", placeholder: "E-Mail", icon: "email", model: "email" },
	{ key: "sms", label: "SMS", type: "tel", placeholder: "SMS", icon: "sms", model: "phone" },
	{ key: "whatsapp", label: "Whatsapp", type: "tel", placeholder: "Whatsapp", iconImage: whatsappIcon, model: "phone" },
	{ key: "telegram", label: "Telegram", type: "tel", placeholder: "Telegram", iconImage: telegramIcon, model: "phone" },
] as const

watch(currentStep, async (value, previous) => {
	if (value < previous) {
		return
	}
	if (!form.value?.reportValidity()) {
		currentStep.value = previous
		return
	}

	switch (previous) {
		case 1:
			if (signUpStore.isPasswordInvalid) {
				toast.error("Senha inválida. Por favor, verifique os requisitos de senha.")
				currentStep.value = previous
			}
			break
		case 2:
			if (signUpStore.isCpfInvalid) {
				toast.error("CPF inválido. Por favor, verifique o CPF informado.")
				currentStep.value = previous
			} else if (signUpStore.isPhoneInvalid) {
				toast.error("Telefone inválido. Por favor, verifique o telefone informado.")
				currentStep.value = previous
			}
			break
		case 3:
			break
		case 4:
			if (!signUpStore.hasEnoughContactChannels) {
				toast.error(`Selecione ao menos ${minContactChannels} formas de contato.`)
				currentStep.value = previous
				return
			}
			try {
				await submitForm()
			} catch (error) {
				toast.error("Erro ao criar conta. Por favor, tente novamente.")
				console.error(error)
				currentStep.value = previous
			}
			break
	}
})

const submitForm = async () => {
	buttonState.value = "sync"

	try {
		await signUpStore.submitForm()
		toast.success("Conta criada com sucesso.")
		router.push("dashboard")
	} catch (error) {
		throw error
	} finally {
		buttonState.value = "enabled"
	}
}

const rulesAnchor = ref<"--default" | "--confirm">("--default")
const setPasswordRulesAnchor = (anchor: null | "default" | "confirm") => {
	if (!anchor) {
		showPasswordRules.value = false
		return
	}
	showPasswordRules.value = true
	rulesAnchor.value = `--${anchor}`
}

interface Uhh extends BaseInputProps {
	class: string
}
const sharedAttributes: Uhh = {
	theme: "dark",
	required: true,
	class: "w-full",
}
const contactChannels = reactive({
	email: false,
	sms: false,
	whatsapp: false,
	telegram: false,
})
</script>

<template>
	<AuthPageWrapper>
		<BaseLogo text complete />

		<div class="lg:w-1/2 box-border items-center justify-center flex flex-col">
			<div class="text-4xl sm:text-5xl xl:text-6xl text-surface font-bold mb-1">
				Crie uma Conta
			</div>
			<div class="text-lg sm:text-xl xl:text-2xl text-surface mb-3">
				{{ stepTitle }}
			</div>

			<form
				ref="form"
				@submit.prevent="currentStep++"
				@keydown.enter="currentStep++"
				class="space-y-2 items-center justify-center flex flex-col p-4 w-100 sm:w-120 lg:w-120 xl:w-140"
			>
				<progress class="w-full mb-8" max="4" :value="currentStep">
					{{ currentStep }} / 4
				</progress>

				<template v-if="currentStep === 1">
					<BaseInput
						v-bind="sharedAttributes"
						type="email"
						placeholder="E-Mail"
						icon="email"
						v-model="signUpStore.email"
					/>
					<BaseInput
						v-bind="sharedAttributes"
						type="password"
						placeholder="Senha"
						icon="lock"
						v-model="signUpStore.password"
						@focusin="setPasswordRulesAnchor('default')"
						@focusout="setPasswordRulesAnchor(null)"
						style="anchor-name: --default"
					/>
					<BaseInput
						v-bind="sharedAttributes"
						type="password"
						placeholder="Confirmar senha"
						icon="lock"
						v-model="signUpStore.confirmPassword"
						@focusin="setPasswordRulesAnchor('confirm')"
						@focusout="setPasswordRulesAnchor(null)"
						style="anchor-name: --confirm"
					/>
					<PasswordRules
						v-show="showPasswordRules"
						:rules="signUpStore.rules"
						id="password-rules"
						class="absolute w-64 bg-surface p-3 mb-4"
					/>
				</template>

				<template v-else-if="currentStep === 2">
					<BaseInput
						v-bind="sharedAttributes"
						type="text"
						placeholder="Nome"
						icon="person"
						v-model="signUpStore.name"
					/>
					<BaseInput
						v-bind="sharedAttributes"
						type="cpf"
						placeholder="CPF"
						icon="article"
						v-model="signUpStore.cpf"
					/>
					<BaseInput
						v-bind="sharedAttributes"
						type="tel"
						placeholder="Telefone"
						icon="phone"
						v-model="signUpStore.phone"
					/>
					<BaseInput
						v-bind="sharedAttributes"
						type="text"
						placeholder="Endereço"
						icon="location_on"
						v-model="signUpStore.address"
					/>
					<BaseInput
						v-bind="sharedAttributes"
						type="date"
						placeholder="Data de nascimento"
						icon="calendar_today"
						v-model="signUpStore.birth_date"
					/>
				</template>

				<template v-else-if="currentStep === 3">
					<BaseSwitch
						label1="Paciente"
						label2="Profissional"
						:value1="<UserType>'patient'"
						:value2="<UserType>'professional'"
						v-model="signUpStore.userType"
					/>
					<ToggleUser v-model="signUpStore.userType" class="mb-4" />
					<BaseSelect
						v-bind="sharedAttributes"
						default-value="Sexo biológico"
						icon="wc"
						v-model="signUpStore.biological_sex"
					>
						<template v-for="tipo in sexTypes" :key="tipo">
							<option :value="tipo">{{ tipo }}</option>
						</template>
					</BaseSelect>
					<BaseSelect
						v-bind="sharedAttributes"
						default-value="Identidade de gênero"
						icon="transgender"
						v-model="signUpStore.gender"
					>
						<template v-for="tipo in genderTypes" :key="tipo">
							<option :value="tipo">{{ tipo }}</option>
						</template>
					</BaseSelect>

					<template v-if="signUpStore.userType === 'professional'">
						<fieldset class="w-full flex flex-row gap-3">
							<BaseInput
								type="crm"
								placeholder="CRM"
								icon="assignment_ind"
								theme="dark"
								class="grow"
								required
								v-model="signUpStore.professionalData.crm"
							/>

							<BaseSelect
								theme="dark"
								default-value="UF"
								required
								class="w-20"
								v-model="signUpStore.professionalData.uf"
							>
								<template v-for="uf in federalUnits" :key="uf">
									<option :value="uf">{{ uf }}</option>
								</template>
							</BaseSelect>
						</fieldset>
						<BaseInput
							v-bind="sharedAttributes"
							placeholder="Especialidade"
							icon="stethoscope"
							required
							v-model="signUpStore.professionalData.specialty"
						/>
						<BaseInput
							v-bind="sharedAttributes"
							placeholder="Local de atuação"
							icon="local_hospital"
							required
							v-model="signUpStore.professionalData.operation_area"
						/>
					</template>
					<template v-else>
						<div class="flex flex-row gap-3 w-full *:min-w-0">
							<BaseInput
								v-bind="sharedAttributes"
								placeholder="Peso"
								icon="weight"
								hint="kg"
								type="custom-number"
								number-mode="positive-decimal"
								v-model="signUpStore.patientData.weight"
							/>
							<BaseInput
								v-bind="sharedAttributes"
								placeholder="Altura"
								icon="height"
								hint="cm"
								type="custom-number"
								number-mode="positive-integer"
								v-model="signUpStore.patientData.height"
							/>
						</div>
						<BaseSelect
							v-bind="sharedAttributes"
							default-value="Tipo Sanguíneo"
							icon="bloodtype"
							v-model="signUpStore.patientData.blood_type"
						>
							<template v-for="tipo in bloodTypes" :key="tipo">
								<option :value="tipo">{{ tipo }}</option>
							</template>
						</BaseSelect>
					</template>
				</template>

				<template v-else>
					<p class="text-base sm:text-lg text-surface mb-2 self-start">
						no mínimo {{ minContactChannels }}
					</p>

					<article
						v-for="option in contactOptions"
						:key="option.key"
						class="flex flex-col w-full rounded-md px-3 cursor-pointer"
					>
						<section>
							<input
								type="checkbox"
								class="h-4 w-4 appearance-none rounded border border-textLight bg-transparent checked:bg-textLight checked:border-textLight"
								v-model="signUpStore.contactChannels[option.key]"
							/>
							<span class="text-textLight text-xl font-bold"> {{ option.label }} </span>
						</section>
						<BaseInput
							v-if="signUpStore.contactChannels[option.key]"
							v-bind="sharedAttributes"
							:type="option.type"
							:placeholder="option.placeholder"
							:icon="'icon' in option ? option.icon : undefined"
							:icon-image="'iconImage' in option ? option.iconImage : undefined"
							v-model="signUpStore[option.model]"
						/>
					</article>
				</template>

				<div class="w-full flex gap-3 *:w-full mt-4">
					<BaseButton
						v-show="currentStep !== 1"
						type="button"
						theme="primary"
						@click="currentStep--"
					>
						Voltar
					</BaseButton>
					<BaseButton
						v-show="currentStep <= 3"
						type="button"
						theme="accent"
						@click="currentStep++"
					>
						Continuar
					</BaseButton>

					<BaseButton
						v-if="currentStep > 3"
						type="submit"
						theme="accent"
						v-model:state="buttonState"
					>
						Criar Conta
					</BaseButton>
				</div>

				<BaseLink to="login">
					<p v-if="currentStep === 1" class="text-textLight text-center">
						Já possui conta? <span class="text-accent">Fazer login</span>
					</p>
				</BaseLink>
			</form>
		</div>
	</AuthPageWrapper>
</template>

<style scoped>
@reference "@/assets/main.css";

progress {
	@apply overflow-hidden rounded-full h-3
		progress-unfilled:bg-primary
		progress-filled:bg-accent
		progress-filled:rounded-2xl
		progress-filled:transition-all
		progress-filled:duration-300;
}

#password-rules {
	position-anchor: v-bind(rulesAnchor);
	bottom: anchor(top);
}
</style>
