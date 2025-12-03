import type { Request } from 'express'
import { lookup } from 'geoip-lite'
import * as countries from 'i18n-iso-countries'

import type { SessionMetadata } from '../types/session-metadata.type'

import { IS_DEV_ENV } from './is-dev.util'

import DeviceDetector = require('device-detector-js')

countries.registerLocale(require('i18n-iso-countries/langs/en.json'))

export function getSessionMetadata(
	req: Request,
	userAgent: string
): SessionMetadata {
	const ip = IS_DEV_ENV
		? '1.178.6.255'
		: Array.isArray(req.headers['cf-connecting-ip'])
			? req.headers['cf-connecting-ip'][0]
			: req.headers['cf-connecting-ip'] ||
				(typeof req.headers['x-forwarded-for'] === 'string'
					? req.headers['x-forwarded-for'].split(',')[0]
					: req.ip) ||
				'1.178.6.255'

	const location = lookup(ip)

	const device = new DeviceDetector().parse(userAgent)

	return {
		location: {
			country:
				(location && countries.getName(location.country, 'en')) ||
				'Undefined',
			city: location?.city ?? 'Undefined',
			latitude: location?.ll[0] || 0,
			longitude: location?.ll[1] || 0
		},
		device: {
			browser: device.client?.name ?? 'Chrome',
			os: device.os?.name ?? 'OS',
			type: device.device?.type ?? 'Type'
		},
		ip
	}
}
