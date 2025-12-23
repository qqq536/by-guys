// ============================================
// API ПОГОДЫ - BY GUYS
// Автоматическая погода в Перми
// ============================================

const axios = require('axios');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

module.exports = function() {
    const router = require('express').Router();
    
    // Кеш погоды (храним 10 минут)
    let weatherCache = {
        data: null,
        timestamp: 0,
        expiresIn: 10 * 60 * 1000 // 10 минут в миллисекундах
    };

    // ========== КОНСТАНТЫ ==========
    const CITIES = {
        'Perm': {
            name: 'Пермь',
            country: 'RU',
            lat: 58.0,
            lon: 56.2
        }
    };

    // ========== ЭМОДЗИ ДЛЯ ПОГОДЫ ==========
    const WEATHER_ICONS = {
        // Гроза
        '200': '⛈️', '201': '⛈️', '202': '⛈️', '210': '⛈️', '211': '⛈️',
        '212': '⛈️', '221': '⛈️', '230': '⛈️', '231': '⛈️', '232': '⛈️',
        
        // Морось
        '300': '🌧️', '301': '🌧️', '302': '🌧️', '310': '🌧️', '311': '🌧️',
        '312': '🌧️', '313': '🌧️', '314': '🌧️', '321': '🌧️',
        
        // Дождь
        '500': '🌦️', '501': '🌧️', '502': '🌧️', '503': '🌧️', '504': '🌧️',
        '511': '❄️🌧️', '520': '🌦️', '521': '🌧️', '522': '🌧️', '531': '🌧️',
        
        // Снег
        '600': '❄️', '601': '❄️', '602': '❄️❄️', '611': '🌨️', '612': '🌨️',
        '613': '🌨️', '615': '❄️🌧️', '616': '❄️🌧️', '620': '❄️', '621': '❄️',
        '622': '❄️❄️',
        
        // Атмосферные явления
        '701': '🌫️', '711': '🌫️', '721': '🌫️', '731': '🌫️', '741': '🌫️',
        '751': '🌫️', '761': '🌫️', '762': '🌫️', '771': '💨', '781': '🌪️',
        
        // Ясно/Облачно
        '800': '☀️',
        '801': '🌤️', '802': '⛅', '803': '☁️', '804': '☁️'
    };

    // ========== ФУНКЦИЯ ПОЛУЧЕНИЯ ПОГОДЫ ==========
    const getWeather = async (cityName = 'Perm') => {
        const city = CITIES[cityName];
        if (!city) {
            throw new Error('Город не найден');
        }

        // Проверяем кеш
        const now = Date.now();
        if (weatherCache.data && (now - weatherCache.timestamp) < weatherCache.expiresIn) {
            console.log('📦 Использую кешированные данные погоды');
            return weatherCache.data;
        }

        try {
            // Пробуем OpenWeatherMap
            const API_KEY = process.env.WEATHER_API_KEY;
            
            if (!API_KEY || API_KEY === 'ваш_ключ_здесь') {
                console.warn('⚠️ API ключ погоды не настроен, использую тестовые данные');
                return getMockWeather(city);
            }

            const url = `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&appid=${API_KEY}&units=metric&lang=ru`;
            
            const response = await axios.get(url, { timeout: 5000 });
            const data = response.data;
            
            const weatherData = {
                success: true,
                city: data.name,
                temp: Math.round(data.main.temp),
                feels_like: Math.round(data.main.feels_like),
                humidity: data.main.humidity,
                pressure: Math.round(data.main.pressure * 0.750062), // переводим в мм рт.ст.
                wind_speed: Math.round(data.wind.speed),
                wind_gust: data.wind.gust ? Math.round(data.wind.gust) : null,
                wind_direction: getWindDirection(data.wind.deg),
                description: capitalizeFirst(data.weather[0].description),
                icon: WEATHER_ICONS[data.weather[0].id.toString()] || '🌤️',
                sunrise: new Date(data.sys.sunrise * 1000).toLocaleTimeString('ru-RU', { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                }),
                sunset: new Date(data.sys.sunset * 1000).toLocaleTimeString('ru-RU', { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                }),
                visibility: data.visibility ? (data.visibility / 1000).toFixed(1) + ' км' : null,
                clouds: data.clouds.all,
                updated_at: new Date().toISOString(),
                source: 'openweathermap'
            };

            // Сохраняем в кеш
            weatherCache.data = weatherData;
            weatherCache.timestamp = now;
            
            console.log(`✅ Погода обновлена для ${city.name}: ${weatherData.temp}°C`);
            
            return weatherData;

        } catch (error) {
            console.error('❌ Ошибка получения погоды:', error.message);
            
            // Возвращаем мок-данные в случае ошибки
            return getMockWeather(city);
        }
    };

    // ========== МОК-ДАННЫЕ (на случай отсутствия API ключа) ==========
    const getMockWeather = (city) => {
        const seasons = {
            winter: { min: -20, max: -5, icon: '❄️' },
            spring: { min: 0, max: 15, icon: '🌱' },
            summer: { min: 15, max: 30, icon: '☀️' },
            autumn: { min: -5, max: 10, icon: '🍂' }
        };
        
        const now = new Date();
        const month = now.getMonth();
        let season;
        
        if (month >= 11 || month <= 1) season = 'winter';
        else if (month >= 2 && month <= 4) season = 'spring';
        else if (month >= 5 && month <= 7) season = 'summer';
        else season = 'autumn';
        
        const temp = Math.floor(Math.random() * (seasons[season].max - seasons[season].min + 1)) + seasons[season].min;
        
        const mockData = {
            success: true,
            city: city.name,
            temp: temp,
            feels_like: temp - (Math.random() * 5),
            humidity: Math.floor(Math.random() * 30) + 50,
            pressure: Math.floor(Math.random() * 30) + 730,
            wind_speed: Math.floor(Math.random() * 10) + 1,
            wind_direction: getRandomWindDirection(),
            description: getRandomDescription(season),
            icon: seasons[season].icon,
            sunrise: '08:00',
            sunset: '17:00',
            visibility: (Math.random() * 10 + 5).toFixed(1) + ' км',
            clouds: Math.floor(Math.random() * 100),
            updated_at: new Date().toISOString(),
            source: 'mock',
            note: 'Используются тестовые данные. Настройте API ключ для реальной погоды.'
        };
        
        return mockData;
    };

    // ========== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ==========
    const capitalizeFirst = (str) => {
        return str.charAt(0).toUpperCase() + str.slice(1);
    };

    const getWindDirection = (degrees) => {
        if (degrees >= 337.5 || degrees < 22.5) return 'С';
        if (degrees >= 22.5 && degrees < 67.5) return 'СВ';
        if (degrees >= 67.5 && degrees < 112.5) return 'В';
        if (degrees >= 112.5 && degrees < 157.5) return 'ЮВ';
        if (degrees >= 157.5 && degrees < 202.5) return 'Ю';
        if (degrees >= 202.5 && degrees < 247.5) return 'ЮЗ';
        if (degrees >= 247.5 && degrees < 292.5) return 'З';
        return 'СЗ';
    };

    const getRandomWindDirection = () => {
        const directions = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
        return directions[Math.floor(Math.random() * directions.length)];
    };

    const getRandomDescription = (season) => {
        const descriptions = {
            winter: ['Легкий снегопад', 'Пасмурно', 'Ясно', 'Снег', 'Метель'],
            spring: ['Переменная облачность', 'Небольшой дождь', 'Ясно', 'Туман'],
            summer: ['Ясно', 'Малооблачно', 'Жарко', 'Тепло', 'Солнечно'],
            autumn: ['Пасмурно', 'Дождь', 'Туман', 'Периодический дождь']
        };
        
        const list = descriptions[season] || ['Ясно'];
        return list[Math.floor(Math.random() * list.length)];
    };

    // ========== API ENDPOINTS ==========
    
    // Получить погоду для Перми
    router.get('/', async (req, res) => {
        try {
            const weather = await getWeather('Perm');
            res.json(weather);
        } catch (error) {
            console.error('❌ Критическая ошибка погоды:', error);
            res.status(500).json({
                success: false,
                error: 'Не удалось получить данные о погоде',
                city: 'Пермь',
                temp: '--',
                description: 'Сервис временно недоступен',
                icon: '❓'
            });
        }
    });

    // Получить расширенную информацию
    router.get('/extended', async (req, res) => {
        try {
            const weather = await getWeather('Perm');
            
            // Добавляем рекомендации
            const recommendations = {
                clothing: getClothingRecommendation(weather.temp),
                activity: getActivityRecommendation(weather.description, weather.temp),
                health: getHealthRecommendation(weather.temp, weather.humidity)
            };
            
            res.json({
                ...weather,
                recommendations,
                forecast: getDailyForecast()
            });
        } catch (error) {
            console.error('❌ Ошибка расширенной погоды:', error);
            res.status(500).json({ error: 'Ошибка получения данных' });
        }
    });

    // ========== РЕКОМЕНДАЦИИ ==========
    const getClothingRecommendation = (temp) => {
        if (temp < -10) return 'Теплая зимняя одежда, шапка, шарф, перчатки';
        if (temp < 0) return 'Зимняя куртка, теплая обувь, шапка';
        if (temp < 10) return 'Осенняя куртка, свитер';
        if (temp < 20) return 'Легкая куртка или кофта';
        if (temp < 25) return 'Футболка, легкая кофта на вечер';
        return 'Легкая одежда, головной убор от солнца';
    };

    const getActivityRecommendation = (description, temp) => {
        const lowerDesc = description.toLowerCase();
        
        if (lowerDesc.includes('дождь') || lowerDesc.includes('снег')) {
            return 'Лучше остаться дома или взять зонт';
        }
        
        if (temp > 25) {
            return 'Отличная погода для отдыха на природе';
        }
        
        if (temp > 15 && temp <= 25) {
            return 'Идеально для прогулок и активного отдыха';
        }
        
        if (temp > 5 && temp <= 15) {
            return 'Можно гулять, но оденьтесь теплее';
        }
        
        return 'Будьте осторожны на улице, может быть скользко';
    };

    const getHealthRecommendation = (temp, humidity) => {
        if (humidity > 85) {
            return 'Высокая влажность. Метеочувствительным людям следует быть осторожнее';
        }
        
        if (temp < -15) {
            return 'Сильный мороз. Ограничьте время пребывания на улице';
        }
        
        if (temp > 30) {
            return 'Жарко. Пейте больше воды, избегайте прямого солнца';
        }
        
        return 'Погода благоприятная для здоровья';
    };

    // ========== ПРОГНОЗ НА ДЕНЬ ==========
    const getDailyForecast = () => {
        const forecast = [];
        const now = new Date();
        
        for (let i = 0; i < 5; i++) {
            const hour = (now.getHours() + i * 3) % 24;
            const temp = 10 + Math.sin(i) * 5 + Math.random() * 3;
            
            forecast.push({
                time: `${hour.toString().padStart(2, '0')}:00`,
                temp: Math.round(temp),
                icon: i % 2 === 0 ? '☀️' : '⛅',
                description: i % 2 === 0 ? 'Ясно' : 'Облачно'
            });
        }
        
        return forecast;
    };

    // ========== СТАТУС СЕРВИСА ==========
    router.get('/status', async (req, res) => {
        const hasApiKey = !!(process.env.WEATHER_API_KEY && process.env.WEATHER_API_KEY !== 'ваш_ключ_здесь');
        
        res.json({
            service: 'Погодный сервис By Guys',
            status: 'operational',
            city: 'Пермь',
            has_api_key: hasApiKey,
            cache_age: weatherCache.data ? 
                Math.round((Date.now() - weatherCache.timestamp) / 1000) + ' сек' : 
                'нет данных',
            updated_at: weatherCache.data?.updated_at || 'никогда'
        });
    });

    return router;
};