import { formatCRM, type FederalUnit, type UserType } from "@/utils"
import User from "./user.model"
import {
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	or,
	serverTimestamp,
	setDoc,
	where,
	type DocumentData,
	type Timestamp,
} from "firebase/firestore"
import type { FormData } from "./baseDocument"
import { db } from "@/database/firebase"
import MedicalPermission from "./medicalPermission.model"
import Patient from "./patient.model"

export type Contacts = { email: string; sms: string; whatsapp: string; telegram: string }

export type ProfessionalData = {
	crm: string
	uf: FederalUnit
	operation_area: string
	specialty: string
}

export type PatientWithProfessionalPermission = {
	patient: Patient
	permissions: MedicalPermission
}

export default class Professional extends User {
	constructor(
		public readonly id: string = "",
		public email: string = "",
		public name: string = "",
		public social_name: string = "",
		public phone: string = "",
		public cpf: string = "",
		public user_type: UserType = "professional",
		public professional_data: ProfessionalData | null = null,
		public created_at: Timestamp | null = null,
		public birth_date: string = "",
		public gender: string = "",
		public biological_sex: string = "",
		public address: string = "",
		public contacts: Contacts = { email: "", sms: "", whatsapp: "", telegram: "" },

	) {
		super()
	}

	static readonly requestsCollectionName = "signupRequests"

	static async getByEmail(email: string) {
		const snapshot = await Professional.getAll({
			constraints: [where("email", "==", email.trim())],
			compositeConstraints: [
				or(
					where("user_type", "==", "professional"),
					where("user_type", "==", "profissional"),
				),
			],
		})

		return snapshot.length === 0 ? null : (snapshot[0] as Professional)
	}

	static get requestCollection() {
		return collection(db, this.requestsCollectionName)
	}

	static emptyRequestRef() {
		return doc(this.requestCollection)
	}

	static requestRef(id: string) {
		return doc(this.requestCollection, id)
	}

	protected static documentConverter(id: string, data: DocumentData): Professional {
		return new Professional(
			id,
			data.email,
			data.name,
			data.social_name,
			data.phone,
			data.cpf,
			"professional",
			this.getProfessionalData(data),
			data.created_at,
			data.birth_date,
			data.gender,
			data.biological_sex,
			data.address,
			data.contacts ?? { email: data.email ?? "", sms: "", whatsapp: "", telegram: "" },

		)
	}

	private static getProfessionalData(data: DocumentData): ProfessionalData {
		return (
			data.professional_data ??
			<ProfessionalData>{
				crm: data.data_profissional.crm,
				uf: data.data_profissional.uf,
				operation_area: data.data_profissional.operation_area,
				specialty: data.data_profissional.specialty,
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
			professional_data: this.professional_data,
			created_at: serverTimestamp(),
			birth_date: this.birth_date,
			gender: this.gender,
			biological_sex: this.biological_sex,
			address: this.address,
			contacts: this.contacts,
		}
	}

	static async get(id: string) {
		return super.get(id) as Promise<Professional | null>
	}

	static async createRequest(id: string, data: FormData) {
		await setDoc(this.requestRef(id), data)
		return id
	}

	static async getRequest(id: string) {
		const snapshot = await getDoc(this.requestRef(id))
		return this.fromDocument(snapshot) as Professional | null
	}

	static async getRequests() {
		const snapshot = await getDocs(this.requestCollection)
		return snapshot.docs
			.map((document) => this.fromDocument(document) as Professional)
			.filter((request) => request !== null)
	}

	static async deleteRequest(id: string) {
		await deleteDoc(this.requestRef(id))
	}

	getFormattedCRM() {
		if (!this.professional_data) {
			return ""
		}

		return formatCRM(this.professional_data.crm, this.professional_data.uf)
	}

	async getMedicalPermissions() {
		return await MedicalPermission.getAllForProfessional(this.id)
	}

	async getPatients(onlyActive = true) {
		return (
			await Promise.all(
				(await this.getMedicalPermissions())
					.filter((item) => !onlyActive || item.status === "active")
					.map(async (item) => await item.getPatient()),
			)
		).filter((item) => item != null)
	}

	async getPatientsWithPermissions() {
		const permissions = await this.getMedicalPermissions()

		return (
			await Promise.all(
				permissions
					.filter((item) => item.status === "active")
					.map(
						async (item) =>
							({
								patient: await item.getPatient(),
								permissions: item,
							}) as PatientWithProfessionalPermission,
					),
			)
		).filter((item) => item != null && item.patient != null && item.permissions != null)
	}
}
