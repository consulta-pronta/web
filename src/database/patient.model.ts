import type { BloodType, UserType } from "@/utils"
import User from "./user.model"
import { serverTimestamp, type DocumentData, type Timestamp } from "firebase/firestore"
import type { FormData } from "./baseDocument"
import MedicalPermission from "./medicalPermission.model"

export type PatientData = {
	weight: number
	height: number
	blood_type: BloodType
}

export type Contacts = { email: string; sms: string; whatsapp: string; telegram: string }

export default class Patient extends User {
	constructor(
		public readonly id: string = "",
		public email: string = "",
		public name: string = "",
		public social_name: string = "",
		public phone: string = "",
		public cpf: string = "",
		public user_type: UserType = "patient",
		public patient_data: PatientData | null = null,
		public created_at: Timestamp | null = null,
		public birth_date: string = "",
		public gender: string = "",
		public biological_sex: string = "",
		public address: string = "",
		public contacts: Contacts = { email: "", sms: "", whatsapp: "", telegram: "" },
	) {
		super()
	}

	protected static documentConverter(id: string, data: DocumentData): Patient {
		return new Patient(
			id,
			data.email,
			data.name,
			data.social_name,
			data.phone,
			data.cpf,
			"patient",
			this.getPatientData(data),
			data.created_at,
			data.birth_date,
			data.gender,
			data.biological_sex,
			data.address,
			data.contacts ?? { email: data.email ?? "", sms: "", whatsapp: "", telegram: "" },

		)
	}

	private static getPatientData(data: DocumentData): PatientData {
		return (
			data.patient_data ??
			<PatientData>{
				weight: data.data_paciente.peso,
				height: data.data_paciente.altura,
				blood_type: data.data_paciente.tipo_sanguineo,
			}
		)
	}

	toMap(): FormData {
		return {
			email: this.email,
			name: this.name,
			social_name: this.social_name,
			phone: this.phone,
			cpf: this.cpf,
			user_type: this.user_type,
			patient_data: this.patient_data,
			created_at: serverTimestamp(),
			birth_date: this.birth_date,
			gender: this.gender,
			biological_sex: this.biological_sex,
			address: this.address,
			contacts: this.contacts,
		}
	}

	static async get(id: string) {
		return super.get(id) as Promise<Patient | null>
	}

	async getMedicalPermissions() {
		return (await MedicalPermission.getAll({
			scope: { patientId: this.id },
		})) as MedicalPermission[]
	}

	async getProfessionals(onlyActive = true) {
		return (
			await Promise.all(
				(await this.getMedicalPermissions())
					.filter((item) => !onlyActive || item.status === "active")
					.map(async (item) => await item.getProfessional()),
			)
		).filter((item) => item != null)
	}
}
