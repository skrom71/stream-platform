import {
	Injectable,
	InternalServerErrorException,
	NotFoundException,
	UnauthorizedException
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { verify } from 'argon2'
import type { Request } from 'express'
import { get } from 'http'

import { PrismaService } from '@/src/core/prisma/prisma.service'
import { RedisService } from '@/src/core/redis/redis.service'
import { getSessionMetadata } from '@/src/shared/utils/session-metadata.util'

import { LoginUserInput } from './inputs/login.input'

@Injectable()
export class SessionService {
	constructor(
		private readonly prismaService: PrismaService,
		private readonly redisService: RedisService,
		private readonly configService: ConfigService
	) {}

	async findByUser(req: Request) {
		const userId = req.session.userId

		if (!userId) {
			throw new NotFoundException('No active session found for user')
		}

		const keys = await this.redisService.get('*')

		if (!keys || keys.length === 0) {
			throw new NotFoundException('No active session found for user')
		}

		const userSessions: Array<any> = []

		for (const key of keys) {
			const sessionData = await this.redisService.get(key)

			if (sessionData) {
				const session = JSON.parse(sessionData)

				if (session.userId === userId) {
					userSessions.push({ ...session, id: key.split(':')[1] })
				}
			}
		}

		userSessions.sort((a, b) => {
			return (
				new Date(b.createdAt).getTime() -
				new Date(a.createdAt).getTime()
			)
		})

		return userSessions.filter(session => session.id !== req.sessionID)
	}

	async findCurrent(req: Request) {
		const sessionId = req.session.id

		const sessionData = await this.redisService.get(
			`${this.configService.getOrThrow('SESSION_FOLDER')}:${sessionId}`
		)

		if (!sessionData) {
			throw new NotFoundException('Session not found')
		}

		const session = JSON.parse(sessionData)

		return { ...session, id: sessionId }
	}

	async login(req: Request, input: LoginUserInput, userAgent: string) {
		const { login, password } = input

		const user = await this.prismaService.user.findFirst({
			where: {
				OR: [
					{ username: { equals: login } },
					{ email: { equals: login } }
				]
			}
		})

		if (!user) {
			throw new NotFoundException('User not found')
		}

		const isValidPassword = await verify(user.password, password)

		if (!isValidPassword) {
			throw new UnauthorizedException('Incorrect password')
		}

		const sessionMetadata = getSessionMetadata(req, userAgent)

		return new Promise((resolve, reject) => {
			req.session.createdAt = new Date()
			req.session.userId = user.id
			req.session.metadata = sessionMetadata

			req.session.save(err => {
				if (err) {
					return reject(
						new InternalServerErrorException(
							'Failed to save session'
						)
					)
				}
				resolve(user)
			})
		})
	}

	async logout(req: Request) {
		return new Promise((resolve, reject) => {
			req.session.destroy(err => {
				if (err) {
					return reject(
						new InternalServerErrorException(
							'Failed to terminate session'
						)
					)
				}

				req.res?.clearCookie(
					this.configService.getOrThrow('SESSION_NAME')
				)
				resolve(true)
			})
		})
	}

	async clearSession(req: Request) {
		req.res?.clearCookie(this.configService.getOrThrow('SESSION_NAME'))
		return true
	}

	async remove(req: Request, sessionId: string) {
		if (req.session.id === sessionId) {
			throw new InternalServerErrorException(
				'Cannot remove the current active session'
			)
		}

		await this.redisService.del(
			`${this.configService.getOrThrow('SESSION_FOLDER')}:${sessionId}`
		)

		return true
	}
}
