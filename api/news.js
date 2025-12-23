// ============================================
// API НОВОСТЕЙ - BY GUYS
// ============================================

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

module.exports = function(upload) {
    const router = require('express').Router();
    const dataPath = path.join(__dirname, '../data/news.json');
    const uploadsPath = path.join(__dirname, '../public/uploads');

    // ========== ИНИЦИАЛИЗАЦИЯ ==========
    const initNewsFile = async () => {
        try {
            await fs.access(dataPath);
            console.log('✅ Файл новостей существует');
        } catch {
            console.log('📁 Создаю файл новостей...');
            await fs.writeFile(dataPath, JSON.stringify([], null, 2));
        }
    };

    // ========== ПОЛУЧИТЬ ВСЕ НОВОСТИ ==========
    router.get('/', async (req, res) => {
        try {
            await initNewsFile();
            const data = await fs.readFile(dataPath, 'utf8');
            let news = JSON.parse(data);
            
            // Преобразуем URL для загрузок
            news = news.map(item => {
                if (item.media_url) {
                    // Если это старый формат URL, конвертируем в новый
                    if (item.media_url.includes('/uploads/')) {
                        const filename = path.basename(item.media_url);
                        const fileType = item.media_type || 'images';
                        item.media_url = `/uploads/${fileType}/${filename}`;
                    }
                }
                return item;
            });
            
            // Сортируем по дате (новые первыми)
            news.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            
            res.json(news);
        } catch (error) {
            console.error('❌ Ошибка загрузки новостей:', error);
            res.status(500).json({ 
                error: 'Ошибка загрузки новостей',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    // ========== ДОБАВИТЬ НОВОСТЬ ==========
    router.post('/', upload.single('media'), async (req, res) => {
        try {
            await initNewsFile();
            
            const { title, content, author = 'Администратор By Guys' } = req.body;
            
            // ВАЛИДАЦИЯ
            if (!title || !content) {
                return res.status(400).json({ 
                    error: 'Заполните обязательные поля: заголовок и содержание' 
                });
            }

            if (title.length > 200) {
                return res.status(400).json({ 
                    error: 'Заголовок слишком длинный (максимум 200 символов)' 
                });
            }

            if (content.length > 10000) {
                return res.status(400).json({ 
                    error: 'Содержание слишком длинное (максимум 10000 символов)' 
                });
            }

            const data = await fs.readFile(dataPath, 'utf8');
            const news = JSON.parse(data);
            
            // Определяем тип медиа
            let media_url = null;
            let media_type = null;
            
            if (req.file) {
                const fileType = req.file.mimetype.split('/')[0];
                media_type = fileType === 'image' ? 'images' : 
                            fileType === 'video' ? 'videos' : 
                            fileType === 'audio' ? 'audio' : 'other';
                media_url = `/uploads/${media_type}/${req.file.filename}`;
            }

            const newNews = {
                id: Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9),
                title: title.trim(),
                content: content.trim(),
                author: author.trim() || 'Администратор By Guys',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                media_url,
                media_type: media_type || null,
                views: 0,
                likes: 0
            };

            news.unshift(newNews); // Добавляем в начало
            await fs.writeFile(dataPath, JSON.stringify(news, null, 2));

            console.log(`✅ Добавлена новость: "${title}"`);
            
            res.json({ 
                success: true, 
                message: 'Новость успешно добавлена!',
                news: newNews 
            });
        } catch (error) {
            console.error('❌ Ошибка добавления новости:', error);
            res.status(500).json({ 
                error: 'Ошибка добавления новости',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    // ========== УДАЛИТЬ НОВОСТЬ ==========
    router.delete('/:id', async (req, res) => {
        try {
            await initNewsFile();
            
            const data = await fs.readFile(dataPath, 'utf8');
            let news = JSON.parse(data);
            
            const newsIndex = news.findIndex(item => item.id === req.params.id);
            
            if (newsIndex === -1) {
                return res.status(404).json({ 
                    error: 'Новость не найдена' 
                });
            }

            // Удаляем связанный файл если есть
            const newsItem = news[newsIndex];
            if (newsItem.media_url) {
                try {
                    const filePath = path.join(__dirname, '../public', newsItem.media_url);
                    if (fsSync.existsSync(filePath)) {
                        fsSync.unlinkSync(filePath);
                        console.log(`🗑️ Удален файл: ${newsItem.media_url}`);
                    }
                } catch (fileError) {
                    console.warn('⚠️ Не удалось удалить файл:', fileError.message);
                }
            }

            // Удаляем новость
            const deletedNews = news.splice(newsIndex, 1)[0];
            await fs.writeFile(dataPath, JSON.stringify(news, null, 2));

            console.log(`🗑️ Удалена новость: "${deletedNews.title}"`);
            
            res.json({ 
                success: true, 
                message: 'Новость успешно удалена',
                deletedId: req.params.id 
            });
        } catch (error) {
            console.error('❌ Ошибка удаления новости:', error);
            res.status(500).json({ 
                error: 'Ошибка удаления новости',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    // ========== ПОЛУЧИТЬ ОДНУ НОВОСТЬ ==========
    router.get('/:id', async (req, res) => {
        try {
            await initNewsFile();
            
            const data = await fs.readFile(dataPath, 'utf8');
            const news = JSON.parse(data);
            
            const newsItem = news.find(item => item.id === req.params.id);
            
            if (!newsItem) {
                return res.status(404).json({ 
                    error: 'Новость не найдена' 
                });
            }

            // Увеличиваем просмотры
            newsItem.views = (newsItem.views || 0) + 1;
            
            // Обновляем в базе
            const updatedNews = news.map(item => 
                item.id === req.params.id ? newsItem : item
            );
            await fs.writeFile(dataPath, JSON.stringify(updatedNews, null, 2));

            res.json(newsItem);
        } catch (error) {
            console.error('❌ Ошибка получения новости:', error);
            res.status(500).json({ 
                error: 'Ошибка получения новости'
            });
        }
    });

    return router;
};