import { ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { RedisStore } from 'connect-redis'
import cookieParser from 'cookie-parser'
import session from 'express-session'

import { CoreModule } from './core/core.module'
import { RedisService } from './core/redis/redis.service'
import { isDev } from './shared/utils/is-dev.util'
import { daysToMs, toBool } from './shared/utils/parse.utils'

async function bootstrap() {
	const app = await NestFactory.create(CoreModule)
	const config = app.get(ConfigService)
	const redis = app.get(RedisService)

	app.use(cookieParser(config.getOrThrow('COOKIES_SECRET')))
	app.useGlobalPipes(new ValidationPipe({ transform: true }))
	app.enableCors({
		origin: config.getOrThrow('ALLOWED_ORIGIN'),
		credentials: true,
		exposedHeaders: ['set-cookie']
	})

	app.use(
		session({
			secret: config.getOrThrow('SESSION_SECRET'),
			name: config.getOrThrow('SESSION_NAME'),
			resave: false,
			saveUninitialized: false,
			cookie: {
				// domain: isDev(config)
				// 	? config.getOrThrow('SESSION_DOMAIN')
				// 	: undefined,
				maxAge: daysToMs(config.getOrThrow<number>('SESSION_MAX_AGE')),
				httpOnly: toBool(config.getOrThrow('SESSION_HTTP_ONLY')),
				secure: toBool(config.getOrThrow('SESSION_SECURE')),
				sameSite: 'lax'
			},
			store: new RedisStore({
				client: redis.getClient(),
				prefix: config.getOrThrow('SESSION_FOLDER')
			})
		})
	)

	await app.listen(config.getOrThrow<number>('APPLICATION_PORT'))
}
bootstrap()
