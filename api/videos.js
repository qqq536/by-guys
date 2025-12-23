// ============================================
// API ВИДЕО - BY GUYS
// ============================================

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

module.exports = function(upload) {
    const router = require('express').Router();
    const dataPath = path.join(__dirname, '../data/videos.json');
    const uploadsPath = path.join(__dirname, '../public/uploads/videos');

    // ========== ИНИЦИАЛИЗАЦИЯ ==========
    const initVideosFile = async () => {
        try {
            await fs.access(dataPath);
            console.log('✅ Файл видео существует');
        } catch {
            console.log('📁 Создаю файл видео...');
            const defaultVideos = [
                {
                    id: 'welcome-video-1',
                    title: 'Добро пожаловать в By Guys!',
                    description: 'Официальное приветствие от основателей компании',
                    author: 'Основатели By Guys',
                    video_url: '/uploads/videos/welcome.mp4',
                    created_at: new Date().toISOString(),
                    views: 0,
                    likes: 0
                }
            ];
            await fs.writeFile(dataPath, JSON.stringify(defaultVideos, null, 2));
        }
        
        // Создаем папку для видео если нет
        if (!fsSync.existsSync(uploadsPath)) {
            fsSync.mkdirSync(uploadsPath, { recursive: true });
        }
    };

    // ========== ПОЛУЧИТЬ ВСЕ ВИДЕО ==========
    router.get('/', async (req, res) => {
        try {
            await initVideosFile();
            const data = await fs.readFile(dataPath, 'utf8');
            let videos = JSON.parse(data);
            
            // Фильтруем несуществующие файлы
            videos = videos.filter(video => {
                if (video.video_url && video.video_url.startsWith('/uploads/')) {
                    const filePath = path.join(__dirname, '../public', video.video_url);
                    return fsSync.existsSync(filePath);
                }
                return true;
            });
            
            // Сортируем по дате (новые первыми)
            videos.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            
            res.json(videos);
        } catch (error) {
            console.error('❌ Ошибка загрузки видео:', error);
            res.status(500).json({ 
                error: 'Ошибка загрузки видео',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    // ========== ДОБАВИТЬ ВИДЕО ==========
    router.post('/', upload.single('video'), async (req, res) => {
        try {
            await initVideosFile();
            
            const { title, description = '', author = 'Администратор By Guys' } = req.body;
            
            // ВАЛИДАЦИЯ
            if (!title || !req.file) {
                return res.status(400).json({ 
                    error: 'Заполните обязательные поля: название и видеофайл' 
                });
            }

            if (title.length > 150) {
                return res.status(400).json({ 
                    error: 'Название слишком длинное (максимум 150 символов)' 
                });
            }

            if (description.length > 2000) {
                return res.status(400).json({ 
                    error: 'Описание слишком длинное (максимум 2000 символов)' 
                });
            }

            const data = await fs.readFile(dataPath, 'utf8');
            const videos = JSON.parse(data);
            
            // Проверяем размер файла
            const fileSizeMB = req.file.size / (1024 * 1024);
            if (fileSizeMB > 100) {
                // Удаляем загруженный файл
                fsSync.unlinkSync(req.file.path);
                return res.status(400).json({ 
                    error: 'Видео слишком большое. Максимум 100MB' 
                });
            }

            const newVideo = {
                id: 'video-' + Date.now().toString() + '-' + Math.random().toString(36).substr(2, 6),
                title: title.trim(),
                description: description.trim(),
                author: author.trim() || 'Администратор By Guys',
                video_url: `/uploads/videos/${req.file.filename}`,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                duration: '0:00', // Можно добавить парсинг длительности
                thumbnail: null, // Можно генерировать превью
                views: 0,
                likes: 0,
                file_size: fileSizeMB.toFixed(2) + ' MB',
                file_type: req.file.mimetype
            };

            videos.unshift(newVideo);
            await fs.writeFile(dataPath, JSON.stringify(videos, null, 2));

            console.log(`✅ Добавлено видео: "${title}" (${fileSizeMB.toFixed(2)} MB)`);
            
            res.json({ 
                success: true, 
                message: 'Видео успешно загружено!',
                video: newVideo 
            });
        } catch (error) {
            // Удаляем файл если ошибка
            if (req.file && req.file.path && fsSync.existsSync(req.file.path)) {
                try {
                    fsSync.unlinkSync(req.file.path);
                } catch (e) {
                    console.error('Ошибка при удалении файла:', e);
                }
            }
            
            console.error('❌ Ошибка добавления видео:', error);
            res.status(500).json({ 
                error: 'Ошибка добавления видео',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    // ========== УДАЛИТЬ ВИДЕО ==========
    router.delete('/:id', async (req, res) => {
        try {
            await initVideosFile();
            
            const data = await fs.readFile(dataPath, 'utf8');
            let videos = JSON.parse(data);
            
            const videoIndex = videos.findIndex(item => item.id === req.params.id);
            
            if (videoIndex === -1) {
                return res.status(404).json({ 
                    error: 'Видео не найдено' 
                });
            }

            // Удаляем файл видео
            const videoItem = videos[videoIndex];
            if (videoItem.video_url && videoItem.video_url.startsWith('/uploads/')) {
                try {
                    const filePath = path.join(__dirname, '../public', videoItem.video_url);
                    if (fsSync.existsSync(filePath)) {
                        fsSync.unlinkSync(filePath);
                        console.log(`🗑️ Удален видеофайл: ${videoItem.video_url}`);
                    }
                } catch (fileError) {
                    console.warn('⚠️ Не удалось удалить видеофайл:', fileError.message);
                }
            }

            // Удаляем видео из списка
            const deletedVideo = videos.splice(videoIndex, 1)[0];
            await fs.writeFile(dataPath, JSON.stringify(videos, null, 2));

            console.log(`🗑️ Удалено видео: "${deletedVideo.title}"`);
            
            res.json({ 
                success: true, 
                message: 'Видео успешно удалено',
                deletedId: req.params.id 
            });
        } catch (error) {
            console.error('❌ Ошибка удаления видео:', error);
            res.status(500).json({ 
                error: 'Ошибка удаления видео',
                details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    });

    // ========== ОБНОВИТЬ СТАТИСТИКУ ПРОСМОТРА ==========
    router.post('/:id/view', async (req, res) => {
        try {
            await initVideosFile();
            
            const data = await fs.readFile(dataPath, 'utf8');
            const videos = JSON.parse(data);
            
            const videoIndex = videos.findIndex(item => item.id === req.params.id);
            
            if (videoIndex === -1) {
                return res.status(404).json({ 
                    error: 'Видео не найдено' 
                });
            }

            // Увеличиваем просмотры
            videos[videoIndex].views = (videos[videoIndex].views || 0) + 1;
            videos[videoIndex].updated_at = new Date().toISOString();
            
            await fs.writeFile(dataPath, JSON.stringify(videos, null, 2));

            res.json({ 
                success: true, 
                views: videos[videoIndex].views 
            });
        } catch (error) {
            console.error('❌ Ошибка обновления просмотров:', error);
            res.status(500).json({ 
                error: 'Ошибка обновления просмотров'
            });
        }
    });

    // ========== ПОИСК ВИДЕО ==========
    router.get('/search/:query', async (req, res) => {
        try {
            await initVideosFile();
            
            const data = await fs.readFile(dataPath, 'utf8');
            let videos = JSON.parse(data);
            
            const query = req.params.query.toLowerCase();
            
            const filteredVideos = videos.filter(video => 
                video.title.toLowerCase().includes(query) || 
                video.description.toLowerCase().includes(query) ||
                video.author.toLowerCase().includes(query)
            );
            
            res.json(filteredVideos);
        } catch (error) {
            console.error('❌ Ошибка поиска видео:', error);
            res.status(500).json({ 
                error: 'Ошибка поиска видео'
            });
        }
    });

    return router;
};