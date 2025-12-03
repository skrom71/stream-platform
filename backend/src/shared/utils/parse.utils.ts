export function daysToMs(days: number): number {
	return days * 24 * 60 * 60 * 1000
}

export function toBool(value: string | undefined | null): boolean {
	return value?.toLowerCase() === 'true'
}
