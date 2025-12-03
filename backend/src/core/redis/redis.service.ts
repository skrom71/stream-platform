import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createClient, RedisClientType } from 'redis'

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
	private client: RedisClientType

	constructor(private readonly config: ConfigService) {
		this.client = createClient({
			url: this.config.getOrThrow<string>('REDIS_URI')
		})
	}

	async onModuleInit() {
		await this.client.connect()
		console.log('🚀 Redis connected')
	}

	async onModuleDestroy() {
		await this.client.quit()
		console.log('🛑 Redis disconnected')
	}

	getClient() {
		return this.client
	}

	async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
		if (ttlSeconds) {
			await this.client.set(key, value, { EX: ttlSeconds })
		} else {
			await this.client.set(key, value)
		}
	}

	async get(key: string): Promise<string | null> {
		return this.client.get(key)
	}

	async del(key: string): Promise<number> {
		return this.client.del(key)
	}
}
