// ============================================
// BY GUYS PRODUCTION SERVER
// Разработчик: Киямов Даниэль
// Версия: 1.0.0
// Статус: PRODUCTION READY
// ============================================

const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

// ========== БЕЗОПАСНОСТЬ ==========
const helmet = require('helmet');
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://allcalc.ru"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
            mediaSrc: ["'self'", "data:"],
            connectSrc: ["'self'", "https://api.openweathermap.org"],
            frameSrc: ["https://allcalc.ru"]
        }
    }
}));

// ========== НАСТРОЙКА ЗАГРУЗКИ ФАЙЛОВ ==========
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const fileType = file.mimetype.split('/')[0];
        let uploadDir = path.join(__dirname, 'public', 'uploads');
        
        // Создаем подпапки по типу файла
        if (fileType === 'image') uploadDir = path.join(uploadDir, 'images');
        else if (fileType === 'video') uploadDir = path.join(uploadDir, 'videos');
        else if (fileType === 'audio') uploadDir = path.join(uploadDir, 'audio');
        else uploadDir = path.join(uploadDir, 'other');
        
        if (!fsSync.existsSync(uploadDir)) {
            fsSync.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { 
        fileSize: 100 * 1024 * 1024, // 100MB максимум
        files: 5 // максимум 5 файлов
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|bmp|webp|svg|mp4|webm|ogg|avi|mov|wmv|mp3|wav|ogg|flac|aac/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Неподдерживаемый тип файла! Разрешены: изображения, видео, аудио'));
        }
    }
});

// ========== MIDDLEWARE ==========
app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static('public', {
    maxAge: '1d',
    index: 'index.html'
}));

// ========== ЛОГГИРОВАНИЕ ==========
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// ========== API ROUTES ==========
// Новости
const newsRouter = require('./api/news')(upload);
app.use('/api/news', newsRouter);

// Видео
const videosRouter = require('./api/videos')(upload);
app.use('/api/videos', videosRouter);

// Погода
const weatherRouter = require('./api/weather')();
app.use('/api/weather', weatherRouter);

// ========== СТАТИЧЕСКИЕ МАРШРУТЫ ==========
// Явно объявляем все статические маршруты
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/счётчик.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'счётчик.html'));
});

app.get('/videos.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'videos.html'));
});

app.get('/weather.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'weather.html'));
});

app.get('/о%20компании%20и%20проекте.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'о компании и проекте.html'));
});

// ========== ЗАГРУЗКА ФАЙЛОВ ==========
app.get('/uploads/:type/:filename', (req, res) => {
    const filePath = path.join(__dirname, 'public', 'uploads', req.params.type, req.params.filename);
    res.sendFile(filePath, (err) => {
        if (err) {
            console.error('Ошибка загрузки файла:', err);
            res.status(404).json({ error: 'Файл не найден' });
        }
    });
});

// ========== HEALTH CHECK ==========
app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        service: 'By Guys Website',
        version: '1.0.0',
        timestamp: new Date().toISOString()
    });
});

// ========== ОБРАБОТКА 404 ==========
app.use((req, res, next) => {
    res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

// ========== ОБРАБОТКА ОШИБОК ==========
app.use((err, req, res, next) => {
    console.error('❌ КРИТИЧЕСКАЯ ОШИБКА:', err.stack);
    
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ 
            error: 'Файл слишком большой. Максимальный размер: 100MB' 
        });
    }
    
    res.status(500).json({ 
        error: 'Внутренняя ошибка сервера',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Обратитесь к администратору'
    });
});

// ========== ЗАПУСК СЕРВЕРА ==========
app.listen(PORT, () => {
    console.log(`
    ============================================
    🚀 BY GUYS WEBSITE ЗАПУЩЕН
    ============================================
    🌐 Сайт: http://localhost:${PORT}
    ⏰ Время: ${new Date().toLocaleString('ru-RU')}
    📁 Папка: ${__dirname}
    ============================================
    👤 Разработчик: Киямов Даниэль
    🏢 Компания: By Guys
    📞 Тех.поддержка: Даниил Розевакин
    ============================================
    `);
});

// ========== ОБРАБОТКА ЗАВЕРШЕНИЯ ==========
process.on('SIGINT', () => {
    console.log('\n🛑 Остановка сервера By Guys...');
    process.exit(0);
});

process.on('uncaughtException', (err) => {
    console.error('🔥 НЕПРЕДВИДЕННАЯ ОШИБКА:', err);
    // Не завершаем процесс, продолжаем работать
});