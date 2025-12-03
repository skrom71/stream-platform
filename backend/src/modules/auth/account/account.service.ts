import { ConflictException, Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { hash } from 'argon2'

import { PrismaService } from '@/src/core/prisma/prisma.service'

import { CreateUserInput } from './inputs/create.user.input'

@Injectable()
export class AccountService {
	constructor(private readonly prismaService: PrismaService) {}

	async fillAll() {
		const users = await this.prismaService.user.findMany()
		return users
	}

	async me(id: string) {
		const user = await this.prismaService.user.findUnique({ where: { id } })

		return user
	}

	async create(input: CreateUserInput) {
		const { username, email, password } = input

		const isUsernameExists = await this.prismaService.user.findUnique({
			where: {
				username
			}
		})

		if (isUsernameExists) {
			throw new ConflictException('That username is already taken.')
		}

		const isEmailExists = await this.prismaService.user.findUnique({
			where: {
				username
			}
		})

		if (isEmailExists) {
			throw new ConflictException('That email is already taken.')
		}

		await this.prismaService.user.create({
			data: {
				username,
				email,
				password: await hash(password),
				displayName: username
			}
		})

		return true
	}
}
