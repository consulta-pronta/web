<script setup lang="ts">
import NavBar from '@/components/NavBar.vue'
import BaseButton from '@/components/bases/BaseButton.vue'
import BaseDialog from '@/components/bases/BaseDialog.vue'
import FormProfile from '@/components/forms/FormProfile.vue'

import { computed, ref, useTemplateRef } from "vue"
import { useAuthStore } from "@/stores/authStore"
import Patient from '@/database/patient.model'
import Professional from '@/database/professional.model'
import { formatToCPF, formatToNumber, formatToPhone } from 'brazilian-values'
import { formatCRM, toBrazilianLocaleDate, timestampDiffYears, stringToTimestamp } from '@/utils'
import PageWrapper from "@/components/wrappers/PageWrapper.vue"
import HeaderWrapper from "@/components/wrappers/HeaderWrapper.vue"
import DefaultContentWrapper from "@/components/wrappers/DefaultContentWrapper.vue"
import BaseIconButton from "@/components/bases/BaseIconButton.vue"
import BaseSideSheet from "@/components/bases/BaseSideSheet.vue"
import ConfigSheet from '@/fragments/ConfigSheet.vue'

const authStore = useAuthStore()
const dialogForm = useTemplateRef("dialogForm")
const formProfile = useTemplateRef("formProfile")

const user = ref<Patient | Professional>(new Patient())
const configVisible = ref(false)
const formType = ref<"personal" | "contacts" | "health" | "professional" | "name">()

const contactLabels = {
	email: "Email",
	sms: "SMS",
	whatsapp: "Whatsapp",
	telegram: "Telegram",
} as const

const contactList = computed(() =>
	(Object.keys(contactLabels) as (keyof typeof contactLabels)[])
		.map((key) => ({
			key,
			label: contactLabels[key],
			value: user.value.contacts?.[key] ?? "",
		}))
		.filter((contact) => contact.value !== ""),
)

const formTitle = computed(() => {
	switch (formType.value) {
		case "personal":
			return "Atualizar dados pessoais"
		case "contacts":
			return "Atualizar meios de contato"
		case "health":
			return "Atualizar informações de saúde"
		case "professional":
			return "Atualizar informações profissionais"
		case "name":
			return "Atualizar nome"
		default:
			return ""
	}
})

authStore.onReady(async (data) => {
	user.value = data as Patient | Professional
})

const openForm = (type: "personal" | "contacts" | "health" | "professional" | "name") => {
	formType.value = type
	formProfile.value?.reset()
	dialogForm.value?.toggle()
}

const handleSubmit = async () => {
	dialogForm.value?.hide()
	await authStore.reloadUser()
	await authStore.onReady(async (data) => {
		user.value = data as Patient | Professional
	})
}
</script>

<template>
	<PageWrapper>
		<HeaderWrapper title="Meu perfil">
			<template #side>
				<BaseIconButton
					icon="settings"
					theme="bright"
					class="p-2"
					@click.prevent.stop="configVisible = true"
				/>
			</template>
		</HeaderWrapper>

		<DefaultContentWrapper class="justify-center">
			<div class="flex flex-col w-full 2xl:w-300 gap-10">
				<div class="flex gap-2">
					<div class="flex flex-col justify-center">
						<div class="flex items-center">
							<p class="text-2xl text-textLight font-bold">{{ user.social_name === "" ? user.name : user.social_name }}</p>
							<BaseButton type="button" theme="textLight" mode="transparent" icon="edit_square" @click="openForm('name')" />
						</div>
						<p class="text-xl text-textLight font-medium opacity-80">{{ user.email }}</p>
					</div>
				</div>

				<hr class="h-1 border-0 bg-textLight w-full m-auto rounded-full opacity-70" />

				<section class="max-h-150 flex flex-col overflow-y-auto gap-5 rounded-2xl">
					<div class="flex flex-col md:flex-row w-full gap-5">
						<div class="bg-primary w-full rounded-2xl md:col-span-1 p-5 flex flex-col h-full gap-4 text-textLight font-bold">
							<div class="flex justify-between">
								<p class="text-xl">Dados pessoais</p>
								<BaseButton type="button" theme="textLight" mode="transparent" icon="edit_square" @click="openForm('personal')" />
							</div>

							<div class="grid grid-cols-2 gap-5">
								<div class="grid col-span-1">
									<p>{{ Math.floor(timestampDiffYears(stringToTimestamp(user.birth_date), stringToTimestamp(new Date().toISOString()))) }} anos</p>
									<p class="font-normal opacity-70">Idade</p>
								</div>
								<div class="grid col-span-1">
									<p>{{ toBrazilianLocaleDate(new Date(user.birth_date)) }}</p>
									<p class="font-normal opacity-70">Data de nascimento</p>
								</div>
								<div class="grid col-span-1">
									<p>{{ user.gender }}</p>
									<p class="font-normal opacity-70">Gênero</p>
								</div>
								<div class="grid col-span-1">
									<p>{{ user.biological_sex }}</p>
									<p class="font-normal opacity-70">Sexo biológico</p>
								</div>
								<div class="grid col-span-1">
									<p>{{ formatToCPF(user.cpf) }}</p>
									<p class="font-normal opacity-70">CPF</p>
								</div>
								<div class="grid col-span-1">
									<p>{{ user.address }}</p>
									<p class="font-normal opacity-70">Endereço</p>
								</div>
							</div>
						</div>

						<div class="bg-primary w-full rounded-2xl md:col-span-1 p-5 flex flex-col h-full gap-4 text-textLight font-bold">
							<div class="flex justify-between">
								<p class="text-xl">Meios de contato</p>
								<BaseButton type="button" theme="textLight" mode="transparent" icon="edit_square" @click="openForm('contacts')" />
							</div>
							<div class="flex flex-col gap-5">
								<div v-for="contact in contactList" :key="contact.key">
									<p>{{ contact.key === "email" ? contact.value : formatToPhone(contact.value) }}</p>
									<p class="font-normal opacity-70">{{ contact.label }}</p>
								</div>
								<p v-if="contactList.length === 0" class="font-normal opacity-70">
									Nenhum meio de contato cadastrado.
								</p>
							</div>
						</div>
					</div>

					<div v-if="user instanceof Patient" class="bg-primary rounded-2xl md:col-span-2 p-5 flex flex-col justify-between h-full gap-4 text-textLight">
						<div class="flex justify-between">
							<p class="text-xl font-bold">Informações de saúde</p>
							<BaseButton type="button" theme="textLight" mode="transparent" icon="edit_square" @click="openForm('health')" />
						</div>
						<div class="grid grid-cols-3 gap-5">
							<div class="grid col-span-1">
								<p>{{ user.patient_data?.blood_type }}</p>
								<p class="font-normal opacity-70">Tipo sanguíneo</p>
							</div>
							<div class="grid col-span-1">
								<p>{{ formatToNumber((user.patient_data?.height || 0) / 100) }}m</p>
								<p class="font-normal opacity-70">Altura</p>
							</div>
							<div class="grid col-span-1">
								<p>{{ user.patient_data?.weight }}kg</p>
								<p class="font-normal opacity-70">Peso</p>
							</div>
						</div>

						<!-- <hr class="h-0.5 border-0 bg-textLight w-full m-auto rounded-full opacity-70" />

						<div class="grid grid-cols-2 gap-5">
							<div class="grid col-span-1">
								<p>{{ userName }}</p>
								<p>{{ userName }}</p>
								<p>{{ userName }}</p>
								<p class="font-normal opacity-70">Alergias</p>
							</div>
							<div class="grid col-span-1">
								<p>{{ userName }}: {{ userName }}</p>
								<p>{{ userName }}: {{ userName }}</p>
								<p>{{ userName }}: {{ userName }}</p>
								<p class="font-normal opacity-70">Histórico familiar</p>
							</div>
						</div> -->
					</div>

					<div v-if="user instanceof Professional" class="bg-primary rounded-2xl md:col-span-2 p-5 flex flex-col justify-between h-full gap-4 text-textLight">
						<div class="flex justify-between">
							<p class="text-xl">Dados profissionais</p>
							<BaseButton type="button" theme="textLight" mode="transparent" icon="edit_square" @click="openForm('professional')" />
						</div>
						<div class="grid grid-cols-3 gap-5">
							<div class="grid col-span-1">
								<p>{{ user.professional_data ? formatCRM(user.professional_data?.crm,user.professional_data?.uf) : "" }}</p>
								<p class="font-normal opacity-70">CRM</p>
							</div>
							<div class="grid col-span-1">
								<p>{{ user.professional_data?.specialty }}</p>
								<p class="font-normal opacity-70">Especialidade</p>
							</div>
							<div class="grid col-span-1">
								<p>{{ user.professional_data?.operation_area }}</p>
								<p class="font-normal opacity-70">Local</p>
							</div>
						</div>
					</div>
				</section>
			</div>
		</DefaultContentWrapper>

		<BaseSideSheet title="Configurações" :visible="configVisible">
			<template #header-options>
				<BaseIconButton icon="close" class="p-2" @click="configVisible = false"/>
			</template>

			<ConfigSheet />
		</BaseSideSheet>

		<BaseDialog :title="formTitle" ref="dialogForm">
			<FormProfile :type="formType" ref="formProfile" @handled-submit="handleSubmit"/>
		</BaseDialog>
	</PageWrapper>
</template>
