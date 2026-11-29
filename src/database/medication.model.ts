import {
	collection,
	doc,
	getDocs,
	limit,
	onSnapshot,
	query,
	serverTimestamp,
	Timestamp,
	where,
	writeBatch,
	type DocumentSnapshot,
} from "firebase/firestore"
import { db } from "@/database/firebase"
import BaseDocument, {
	type CollectionOptions,
	type CollectionScope,
	type DocumentData,
	type QueryOptions,
} from "./baseDocument"
import User from "./user.model"
import { DATE_NOT_PROVIDED, toBrazilianLocaleDate } from "@/utils"

export type MedicationRoute =
	"oral" | "sublingual" | "externo" | "inalatorio" | "retal" | "oftalmico" | "oftologico"

export type MedicationDoseUnit =
	"miligrama" | "grama" | "micrograma" | "mililitro" | "unidade_internacional" | "tablete"

export type MedicationFrequencyUnit = "minuto" | "hora" | "dia" | "semana" | "mes"

export type MedicationScheduledDose = {
	key: string
	time: string
	taken: boolean
}

export function getDoseHighlightLabel(
	dose: MedicationScheduledDose,
	now: number = Date.now(),
): string {
	if (new Date(dose.key).getTime() >= now) return "Próxima dose"
	return dose.taken ? "Última dose" : "Dose pendente"
}

export function getHighlightedDoseKey(
	doses: MedicationScheduledDose[],
	now: number = Date.now(),
): string | null {
	const upcomingUntaken = doses.find((dose) => !dose.taken && new Date(dose.key).getTime() >= now)
	if (upcomingUntaken) return upcomingUntaken.key

	const nextUntaken = doses.find((dose) => !dose.taken)
	if (nextUntaken) return nextUntaken.key

	const upcomingDose = doses.find((dose) => new Date(dose.key).getTime() >= now)
	return upcomingDose?.key ?? doses.at(-1)?.key ?? null
}

export const doseUnitLabels: Record<MedicationDoseUnit, string> = {
	miligrama: "mg",
	grama: "g",
	micrograma: "mcg",
	mililitro: "ml",
	unidade_internacional: "UI",
	tablete: "tablete(s)",
}

export const frequencyUnitLabels: Record<MedicationFrequencyUnit, string> = {
	minuto: "minutos",
	hora: "horas",
	dia: "dias",
	semana: "semanas",
	mes: "meses",
}

export default class Medication extends BaseDocument {
	constructor(
		public readonly id: string = "",
		public name: string = "",
		public route: MedicationRoute = "oral",
		public dose_value: number = 0,
		public dose_unit: MedicationDoseUnit = "miligrama",
		public frequency_value: number = 0,
		public frequency_unit: MedicationFrequencyUnit = "hora",
		public duration_days: number = 0,
		public start_at: Timestamp | null = null,
		public custom_instructions: string = "",
		public notes: string = "",
		public taken_dates: Record<string, boolean> = {},
		public registered_in: Timestamp | null = null,
		public patient_id: string = "",
		public prescribed_by: string = "",
	) {
		super()
	}

	static readonly collectionName = "medications"

	protected static getCollectionPath(scope?: CollectionScope): string {
		const userId = scope?.userId

		if (!userId) {
			throw new Error("Medications requires scope.userId")
		}

		return User.resolvePath(userId, this.collectionName)
	}

	protected static documentConverter(
		id: string,
		data: DocumentData,
		snapshot?: DocumentSnapshot,
	): Medication {
		return new Medication(
			id,
			data.name,
			data.route,
			data.dose_value,
			data.dose_unit,
			data.frequency_value,
			data.frequency_unit,
			data.duration_days,
			data.start_at,
			data.custom_instructions,
			data.notes,
			data.taken_dates ?? {},
			data.registered_in,
			snapshot?.ref.parent.parent?.id ?? "",
			data.prescribed_by ?? "",
		)
	}

	toMap(): Record<string, unknown> {
		return {
			name: this.name,
			route: this.route,
			dose_value: this.dose_value,
			dose_unit: this.dose_unit,
			frequency_value: this.frequency_value,
			frequency_unit: this.frequency_unit,
			duration_days: this.duration_days,
			start_at: this.start_at,
			custom_instructions: this.custom_instructions,
			notes: this.notes,
			registered_in: this.registered_in ?? serverTimestamp(),
			prescribed_by: this.prescribed_by,
		}
	}

	private static doseLogsCollection(medicationId: string, options: CollectionOptions = {}) {
		return collection(db, this.resolvePath(medicationId, "dose_logs", options.scope))
	}

	static listenDoseLogs(
		medicationId: string,
		selectedDate: string,
		callback: (statuses: Record<string, boolean>) => void,
		options: CollectionOptions = {},
		onError?: (error: Error) => void,
	) {
		const dayStart = new Date(`${selectedDate}T00:00:00`)
		if (!Number.isFinite(dayStart.getTime())) {
			throw new Error(`Invalid dose schedule date: ${selectedDate}`)
		}
		const dayEnd = new Date(dayStart)
		dayEnd.setDate(dayEnd.getDate() + 1)

		const doseQuery = query(
			this.doseLogsCollection(medicationId, options),
			where("scheduled_at", ">=", Timestamp.fromDate(dayStart)),
			where("scheduled_at", "<", Timestamp.fromDate(dayEnd)),
		)

		return onSnapshot(
			doseQuery,
			(snapshot) => {
				const statuses: Record<string, boolean> = {}
				for (const dose of snapshot.docs) {
					statuses[dose.id] = dose.data().status === "taken"
				}
				callback(statuses)
			},
			onError,
		)
	}

	static async prescribe(patientId: string, professionalId: string, medication: Medication) {
		medication.prescribed_by = professionalId

		return await this.set(medication.toMap(), { scope: { userId: patientId } })
	}

	static async getAllForProfessional(professionalId: string) {
		return await this.getAllFromCollectionGroup({
			constraints: [where("prescribed_by", "==", professionalId)],
		})
	}

	static async getAllFromCollectionGroup(options?: QueryOptions) {
		return (await super.getAllFromCollectionGroup(options)) as Medication[]
	}

	async deletePrescription() {
		await Medication.delete(this.id, { scope: { userId: this.patient_id } })
	}

	async updateDose(doseKey: string, taken: boolean, options: CollectionOptions = {}) {
		const scheduledDate = new Date(doseKey)
		if (!Number.isFinite(scheduledDate.getTime())) {
			throw new Error(`Invalid scheduled dose key: ${doseKey}`)
		}

		const batch = writeBatch(db)
		const doseRef = doc(Medication.doseLogsCollection(this.id, options), doseKey)
		if (taken) {
			batch.set(doseRef, {
				scheduled_at: Timestamp.fromDate(scheduledDate),
				status: "taken",
				taken_at: Timestamp.now(),
			})
		} else {
			batch.delete(doseRef)
		}

		const legacyKeys = [
			Medication.formatLegacyDateKey(scheduledDate),
			Medication.formatLocalDateKey(scheduledDate),
			`${Medication.formatLocalDateKey(scheduledDate)} `,
		]
		const legacyUpdates: Record<string, boolean> = {}
		for (const key of legacyKeys) {
			if (this.taken_dates?.[key] === true) {
				legacyUpdates[`taken_dates.${key}`] = false
			}
		}
		if (Object.keys(legacyUpdates).length > 0) {
			batch.update(Medication.ref(this.id, options), legacyUpdates)
		}

		await batch.commit()
		for (const key of legacyKeys) {
			if (`taken_dates.${key}` in legacyUpdates) {
				this.taken_dates[key] = false
			}
		}
	}

	getDoseString() {
		const doseUnit =
			this.dose_value > 1
				? this.dose_unit === "unidade_internacional"
					? "unidades_internacionais"
					: this.dose_unit + "s"
				: this.dose_unit
		return `${this.dose_value} ${doseUnit.replace("_", " ")}`
	}

	getFrequencyString() {
		const frequencyUnit =
			this.frequency_value > 1
				? this.frequency_unit === "mes"
					? "meses"
					: this.frequency_unit + "s"
				: this.frequency_unit
		return `${this.frequency_value} ${frequencyUnit}`
	}

	private static addFrequency(
		date: Date,
		frequencyUnit: MedicationFrequencyUnit,
		frequencyValue: number,
	): Date {
		const next = new Date(date)

		switch (frequencyUnit) {
			case "minuto":
				next.setTime(next.getTime() + frequencyValue * 60_000)
				break
			case "hora":
				next.setTime(next.getTime() + frequencyValue * 3_600_000)
				break
			case "dia":
				next.setTime(next.getTime() + frequencyValue * 86_400_000)
				break
			case "semana":
				next.setTime(next.getTime() + frequencyValue * 7 * 86_400_000)
				break
			case "mes":
				next.setMonth(next.getMonth() + frequencyValue)
				break
		}

		return next
	}

	private static formatLocalDateKey(date: Date): string {
		const year = date.getFullYear()
		const month = String(date.getMonth() + 1).padStart(2, "0")
		const day = String(date.getDate()).padStart(2, "0")
		return `${year}-${month}-${day}`
	}

	private static formatLegacyDateKey(date: Date): string {
		const dateKey = Medication.formatLocalDateKey(date)
		const hours = String(date.getHours()).padStart(2, "0")
		const minutes = String(date.getMinutes()).padStart(2, "0")

		return `${dateKey}T${hours}:${minutes}`
	}

	getSchedule(
		selectedDate: string,
		takenDoseKeys: Record<string, boolean> = {},
	): MedicationScheduledDose[] {
		if (!this.start_at || this.frequency_value <= 0) {
			return []
		}

		const start = this.start_at.toDate()
		const end = new Date(start)
		end.setDate(end.getDate() + this.duration_days)

		const doses: { key: string; time: string; taken: boolean }[] = []
		let current = new Date(start)

		while (current < end) {
			if (Medication.formatLocalDateKey(current) === selectedDate) {
				const key = current.toISOString()
				doses.push({
					key,
					time: current.toLocaleTimeString("pt-BR", {
						hour: "2-digit",
						minute: "2-digit",
					}),
					taken:
						takenDoseKeys[key] ??
						this.taken_dates?.[Medication.formatLegacyDateKey(current)] ??
						(false),
				})
			}

			current = Medication.addFrequency(current, this.frequency_unit, this.frequency_value)
		}

		const onlyDose = doses[0]
		if (doses.length === 1 && onlyDose && this.hasLegacyDailyMark(selectedDate) && !onlyDose.taken) {
			onlyDose.taken = true
		}

		return doses
	}

	hasLegacyDailyMark(selectedDate: string): boolean {
		return this.taken_dates?.[selectedDate] === true || this.taken_dates?.[`${selectedDate} `] === true
	}

	getEndDate(): Date | null {
		if (!this.start_at) {
			return null
		}

		const end = new Date(this.start_at.toDate())
		end.setDate(end.getDate() + this.duration_days)

		return end
	}

	getPeriodString() {
		const end = this.getEndDate()
		if (!this.start_at || !end) {
			return DATE_NOT_PROVIDED
		}

		const lastDay = new Date(end)
		lastDay.setDate(lastDay.getDate() - 1)

		const startString = toBrazilianLocaleDate(this.start_at.toDate())
		const lastDayString = toBrazilianLocaleDate(lastDay)

		return `${startString} até ${lastDayString}`
	}

	isTreatmentOver(now: number): boolean {
		const end = this.getEndDate()

		return end !== null && now >= end.getTime()
	}

	static async update(id: string, data: Partial<Medication>, options: CollectionOptions = {}) {
		return super.update(id, data, options)
	}

	static async delete(id: string, options: CollectionOptions = {}) {
		const doseLogs = this.doseLogsCollection(id, options)
		while (true) {
			const snapshot = await getDocs(query(doseLogs, limit(450)))
			if (snapshot.empty) break

			const batch = writeBatch(db)
			for (const dose of snapshot.docs) {
				batch.delete(dose.ref)
			}
			await batch.commit()
		}

		return super.delete(id, options)
	}
}
