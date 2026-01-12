// Главный класс Дневника Трейдера
class TraderDiary {
    constructor() {
        this.trades = JSON.parse(localStorage.getItem('traderTrades')) || [];
        this.chart = null;
        this.currentFilter = 'all';
        this.searchQuery = '';

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderTrades();
        this.updateStats();
        this.initCharts();
        this.setTodayDate();
    }

    setTodayDate() {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('date').value = today;
    }

    setupEventListeners() {
        // Форма добавления сделки - ИСПРАВЛЕНО!
        const tradeForm = document.getElementById('tradeForm');
        if (tradeForm) {
            tradeForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addTrade();
                return false;
            });
        }

        // Фильтры
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentFilter = e.target.dataset.filter;
                this.renderTrades();
            });
        });

        // Поиск
        const searchInput = document.getElementById('search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.renderTrades();
            });
        }

        // Экспорт/Импорт
        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportData());
        }

        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.addEventListener('click', () => document.getElementById('importFile').click());
        }

        const importFile = document.getElementById('importFile');
        if (importFile) {
            importFile.addEventListener('change', (e) => this.importData(e));
        }

        const clearBtn = document.getElementById('clearBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearData());
        }

        // Модальное окно
        const closeBtn = document.querySelector('.close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.closeModal());
        }

        window.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.closeModal();
            }
        });
    }

    addTrade() {
        console.log('addTrade вызван'); // Для отладки

        const form = document.getElementById('tradeForm');

        // Получаем значения из формы
        const formData = {
            date: document.getElementById('date').value,
            type: document.getElementById('type').value,
            asset: document.getElementById('asset').value.toUpperCase(),
            strategy: document.getElementById('strategy').value,
            entryPrice: parseFloat(document.getElementById('entry').value) || 0,
            exitPrice: parseFloat(document.getElementById('exit').value) || 0,
            quantity: parseFloat(document.getElementById('quantity').value) || 1,
            commission: parseFloat(document.getElementById('commission').value) || 0.1,
            notes: document.getElementById('notes').value
        };

        // Проверка обязательных полей
        if (!formData.date || !formData.asset || !formData.entryPrice || !formData.exitPrice) {
            this.showNotification('❌ Заполните все обязательные поля!', 'error');
            return;
        }

        const trade = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            ...formData,
            timestamp: new Date().toISOString()
        };

        // Расчет прибыли/убытка
        const priceDiff = trade.exitPrice - trade.entryPrice;
        const positionSize = trade.entryPrice * trade.quantity;
        const commissionAmount = positionSize * (trade.commission / 100);
        trade.profit = (priceDiff * trade.quantity) - commissionAmount;
        trade.isProfit = trade.profit > 0;
        trade.roi = positionSize > 0 ? ((trade.profit / positionSize) * 100).toFixed(2) : '0.00';

        console.log('Добавляемая сделка:', trade); // Для отладки

        this.trades.unshift(trade); // Добавляем в начало
        this.saveToLocalStorage();
        this.renderTrades();
        this.updateStats();
        this.updateCharts();

        // Сброс формы
        form.reset();
        this.setTodayDate();

        // Устанавливаем значения по умолчанию
        document.getElementById('quantity').value = 1;
        document.getElementById('commission').value = 0.1;

        // Показываем уведомление
        this.showNotification(
            trade.isProfit ? '✅ Сделка успешно добавлена!' : '⚠️ Сделка добавлена (убыток)',
            trade.isProfit ? 'success' : 'warning'
        );
    }

    editTrade(id) {
        const trade = this.trades.find(t => t.id === id);
        if (!trade) return;

        // Открываем модальное окно с формой редактирования
        const modal = document.getElementById('editModal');
        const form = document.getElementById('editForm');

        form.innerHTML = `
            <input type="hidden" id="editId" value="${trade.id}">
            <div class="form-group">
                <label for="editDate"><i class="far fa-calendar"></i> Дата сделки</label>
                <input type="date" id="editDate" value="${trade.date}" required>
            </div>
            <div class="form-group">
                <label for="editAsset"><i class="fas fa-coins"></i> Актив</label>
                <input type="text" id="editAsset" value="${trade.asset}" required>
            </div>
            <div class="form-group">
                <label for="editStrategy"><i class="fas fa-chess-board"></i> Стратегия</label>
                <select id="editStrategy" required>
                    <option value="gaps" ${trade.strategy === 'gaps' ? 'selected' : ''}>Гэпы</option>
                    <option value="breakout" ${trade.strategy === 'breakout' ? 'selected' : ''}>Пробой</option>
                    <option value="pullback" ${trade.strategy === 'pullback' ? 'selected' : ''}>Откат</option>
                    <option value="trend" ${trade.strategy === 'trend' ? 'selected' : ''}>Тренд</option>
                    <option value="scalping" ${trade.strategy === 'scalping' ? 'selected' : ''}>Скальпинг</option>
                    <option value="swing" ${trade.strategy === 'swing' ? 'selected' : ''}>Свинг</option>
                    <option value="other" ${trade.strategy === 'other' ? 'selected' : ''}>Другая</option>
                </select>
            </div>
            <div class="form-group">
                <label for="editEntry"><i class="fas fa-sign-in-alt"></i> Цена входа</label>
                <input type="number" step="0.01" id="editEntry" value="${trade.entryPrice}" required>
            </div>
            <div class="form-group">
                <label for="editExit"><i class="fas fa-sign-out-alt"></i> Цена выхода</label>
                <input type="number" step="0.01" id="editExit" value="${trade.exitPrice}" required>
            </div>
            <div class="form-group">
                <label for="editQuantity"><i class="fas fa-layer-group"></i> Количество</label>
                <input type="number" step="0.01" id="editQuantity" value="${trade.quantity}" required>
            </div>
            <div class="form-group">
                <label for="editNotes"><i class="far fa-sticky-note"></i> Заметки</label>
                <textarea id="editNotes" rows="3">${trade.notes || ''}</textarea>
            </div>
            <button type="submit" class="btn btn-primary">
                <i class="fas fa-save"></i> Сохранить изменения
            </button>
        `;

        // Обработчик сохранения
        form.onsubmit = (e) => {
            e.preventDefault();
            this.saveEdit();
            return false;
        };

        modal.style.display = 'block';
    }

    saveEdit() {
        const id = parseInt(document.getElementById('editId').value);
        const tradeIndex = this.trades.findIndex(t => t.id === id);

        if (tradeIndex === -1) return;

        const updatedTrade = {
            ...this.trades[tradeIndex],
            date: document.getElementById('editDate').value,
            asset: document.getElementById('editAsset').value.toUpperCase(),
            strategy: document.getElementById('editStrategy').value,
            entryPrice: parseFloat(document.getElementById('editEntry').value),
            exitPrice: parseFloat(document.getElementById('editExit').value),
            quantity: parseFloat(document.getElementById('editQuantity').value),
            notes: document.getElementById('editNotes').value
        };

        // Пересчет прибыли
        const priceDiff = updatedTrade.exitPrice - updatedTrade.entryPrice;
        const positionSize = updatedTrade.entryPrice * updatedTrade.quantity;
        const commissionAmount = positionSize * (updatedTrade.commission / 100);
        updatedTrade.profit = (priceDiff * updatedTrade.quantity) - commissionAmount;
        updatedTrade.isProfit = updatedTrade.profit > 0;
        updatedTrade.roi = positionSize > 0 ? ((updatedTrade.profit / positionSize) * 100).toFixed(2) : '0.00';

        this.trades[tradeIndex] = updatedTrade;
        this.saveToLocalStorage();
        this.renderTrades();
        this.updateStats();
        this.updateCharts();
        this.closeModal();

        this.showNotification('✅ Сделка обновлена!', 'success');
    }

    deleteTrade(id) {
        if (confirm('Удалить эту сделку?')) {
            this.trades = this.trades.filter(t => t.id !== id);
            this.saveToLocalStorage();
            this.renderTrades();
            this.updateStats();
            this.updateCharts();

            this.showNotification('🗑️ Сделка удалена', 'info');
        }
    }

    renderTrades() {
        const container = document.getElementById('tradesContainer');
        if (!container) return;

        let filteredTrades = this.trades;

        // Применяем фильтр
        if (this.currentFilter === 'profit') {
            filteredTrades = filteredTrades.filter(t => t.isProfit);
        } else if (this.currentFilter === 'loss') {
            filteredTrades = filteredTrades.filter(t => !t.isProfit);
        } else if (this.currentFilter === 'gaps') {
            filteredTrades = filteredTrades.filter(t => t.strategy === 'gaps');
        }

        // Применяем поиск
        if (this.searchQuery) {
            filteredTrades = filteredTrades.filter(t =>
                t.asset.toLowerCase().includes(this.searchQuery) ||
                (t.notes && t.notes.toLowerCase().includes(this.searchQuery))
            );
        }

        if (filteredTrades.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-clipboard-list"></i>
                    <p>${this.trades.length === 0 ? 'Нет сохраненных сделок' : 'Сделки не найдены'}</p>
                    <p class="subtext">${this.trades.length === 0 ? 'Добавьте первую сделку!' : 'Попробуйте изменить фильтры'}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filteredTrades.map(trade => `
            <div class="trade-item ${trade.isProfit ? 'profit' : 'loss'}">
                <span>${this.formatDate(trade.date)}</span>
                <span><strong>${trade.asset}</strong> (${trade.type === 'buy' ? 'Long' : 'Short'})</span>
                <span>
                    <span class="strategy-badge" style="
                        background: ${this.getStrategyColor(trade.strategy)};
                        color: white;
                        padding: 3px 8px;
                        border-radius: 12px;
                        font-size: 12px;
                    ">
                        ${this.getStrategyName(trade.strategy)}
                    </span>
                </span>
                <span class="trade-profit ${trade.isProfit ? 'positive' : 'negative'}">
                    ${trade.isProfit ? '+' : ''}${this.formatCurrency(trade.profit)}
                    <small>(${trade.roi}%)</small>
                </span>
                <span class="trade-actions">
                    <button onclick="window.traderDiary.editTrade(${trade.id})" title="Редактировать">
                        <i class="fas fa-edit" style="color: #3498db;"></i>
                    </button>
                    <button onclick="window.traderDiary.deleteTrade(${trade.id})" title="Удалить">
                        <i class="fas fa-trash" style="color: #e74c3c;"></i>
                    </button>
                </span>
            </div>
        `).join('');
    }

    updateStats() {
        // Обновляем основные балансы
        const totalProfit = this.trades.filter(t => t.isProfit).reduce((sum, t) => sum + t.profit, 0);
        const totalLoss = Math.abs(this.trades.filter(t => !t.isProfit).reduce((sum, t) => sum + t.profit, 0));
        const totalBalance = totalProfit - totalLoss;

        // Обновляем UI
        const totalProfitEl = document.getElementById('totalProfit');
        const totalLossEl = document.getElementById('totalLoss');
        const totalBalanceEl = document.getElementById('totalBalance');

        if (totalProfitEl) totalProfitEl.textContent = this.formatCurrency(totalProfit);
        if (totalLossEl) totalLossEl.textContent = this.formatCurrency(totalLoss);
        if (totalBalanceEl) totalBalanceEl.textContent = this.formatCurrency(totalBalance);

        // Если нет сделок - сброс статистики
        if (this.trades.length === 0) {
            this.resetStats();
            return;
        }

        const profitableTrades = this.trades.filter(t => t.isProfit);
        const losingTrades = this.trades.filter(t => !t.isProfit);

        // Основная статистика
        const winRate = ((profitableTrades.length / this.trades.length) * 100).toFixed(1);
        const avgWin = profitableTrades.length > 0 ? totalProfit / profitableTrades.length : 0;
        const avgLoss = losingTrades.length > 0 ? totalLoss / losingTrades.length : 0;

        // Обновляем UI
        const winRateEl = document.getElementById('winRate');
        const totalTradesEl = document.getElementById('totalTrades');
        const avgWinEl = document.getElementById('avgWin');
        const avgLossEl = document.getElementById('avgLoss');

        if (winRateEl) winRateEl.textContent = `${winRate}%`;
        if (totalTradesEl) totalTradesEl.textContent = this.trades.length;
        if (avgWinEl) avgWinEl.textContent = this.formatCurrency(avgWin);
        if (avgLossEl) avgLossEl.textContent = this.formatCurrency(avgLoss);

        // Детальная статистика
        this.updateDetailedStats();
    }

    updateDetailedStats() {
        // Статистика по стратегиям
        const strategyStats = {};
        this.trades.forEach(trade => {
            if (!strategyStats[trade.strategy]) {
                strategyStats[trade.strategy] = {
                    count: 0,
                    profit: 0,
                    wins: 0,
                    losses: 0
                };
            }
            strategyStats[trade.strategy].count++;
            strategyStats[trade.strategy].profit += trade.profit;
            if (trade.isProfit) {
                strategyStats[trade.strategy].wins++;
            } else {
                strategyStats[trade.strategy].losses++;
            }
        });

        // Находим лучшую и худшую стратегию
        let bestStrategy = '-';
        let worstStrategy = '-';
        let maxProfit = -Infinity;
        let minProfit = Infinity;

        Object.entries(strategyStats).forEach(([strategy, stats]) => {
            if (stats.profit > maxProfit) {
                maxProfit = stats.profit;
                bestStrategy = this.getStrategyName(strategy);
            }
            if (stats.profit < minProfit) {
                minProfit = stats.profit;
                worstStrategy = this.getStrategyName(strategy);
            }
        });

        // Profit Factor
        const totalWins = this.trades.filter(t => t.isProfit).reduce((sum, t) => sum + t.profit, 0);
        const totalLosses = Math.abs(this.trades.filter(t => !t.isProfit).reduce((sum, t) => sum + t.profit, 0));
        const profitFactor = totalLosses > 0 ? (totalWins / totalLosses).toFixed(2) : '∞';

        // Максимальные серии
        let currentStreak = 0;
        let maxWinStreak = 0;
        let maxLossStreak = 0;

        this.trades.forEach(trade => {
            if (trade.isProfit) {
                currentStreak = Math.max(currentStreak + 1, 0);
                maxWinStreak = Math.max(maxWinStreak, currentStreak);
            } else {
                currentStreak = Math.min(currentStreak - 1, 0);
                maxLossStreak = Math.max(maxLossStreak, Math.abs(currentStreak));
            }
        });

        // Обновляем UI
        const bestStrategyEl = document.getElementById('bestStrategy');
        const worstStrategyEl = document.getElementById('worstStrategy');
        const profitFactorEl = document.getElementById('profitFactor');
        const maxWinStreakEl = document.getElementById('maxWinStreak');
        const maxLossStreakEl = document.getElementById('maxLossStreak');
        const strategyStatsEl = document.getElementById('strategyStats');

        if (bestStrategyEl) bestStrategyEl.textContent = bestStrategy;
        if (worstStrategyEl) worstStrategyEl.textContent = worstStrategy;
        if (profitFactorEl) profitFactorEl.textContent = profitFactor;
        if (maxWinStreakEl) maxWinStreakEl.textContent = maxWinStreak;
        if (maxLossStreakEl) maxLossStreakEl.textContent = maxLossStreak;

        // Статистика по стратегиям в виде текста
        if (strategyStatsEl) {
            const strategyText = Object.entries(strategyStats)
                .map(([strategy, stats]) => {
                    const winRate = stats.count > 0 ? ((stats.wins / stats.count) * 100).toFixed(1) : 0;
                    return `${this.getStrategyName(strategy)}: ${stats.count} сделок, ${winRate}% винрейт`;
                })
                .join('<br>');

            strategyStatsEl.innerHTML = strategyText;
        }
    }

    initCharts() {
        const ctx = document.getElementById('strategyChart');
        if (!ctx) return;

        this.chart = new Chart(ctx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [
                        '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                        '#9966FF', '#FF9F40', '#C9CBCF'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                return `${label}: ${value} сделок`;
                            }
                        }
                    }
                }
            }
        });
    }

    updateCharts() {
        if (!this.chart) return;

        const strategyCounts = {};
        this.trades.forEach(trade => {
            strategyCounts[trade.strategy] = (strategyCounts[trade.strategy] || 0) + 1;
        });

        this.chart.data.labels = Object.keys(strategyCounts).map(s => this.getStrategyName(s));
        this.chart.data.datasets[0].data = Object.values(strategyCounts);
        this.chart.update();
    }

    exportData() {
        const dataStr = JSON.stringify(this.trades, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);

        const exportFileDefaultName = `trader-diary-${new Date().toISOString().split('T')[0]}.json`;

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();

        this.showNotification('📥 Данные экспортированы!', 'success');
    }

    importData(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importedTrades = JSON.parse(e.target.result);

                // Проверяем структуру данных
                if (Array.isArray(importedTrades) && importedTrades.length > 0) {
                    // Добавляем новые ID для импортированных сделок
                    const newTrades = importedTrades.map(trade => ({
                        ...trade,
                        id: Date.now() + Math.random() // Новый уникальный ID
                    }));

                    this.trades = [...newTrades, ...this.trades];
                    this.saveToLocalStorage();
                    this.renderTrades();
                    this.updateStats();
                    this.updateCharts();

                    this.showNotification(`✅ Импортировано ${importedTrades.length} сделок`, 'success');
                } else {
                    throw new Error('Неверный формат файла');
                }
            } catch (error) {
                this.showNotification('❌ Ошибка импорта: неверный формат файла', 'error');
            }
        };
        reader.readAsText(file);

        // Сбрасываем input file
        event.target.value = '';
    }

    clearData() {
        if (confirm('Вы уверены? Это удалит ВСЕ сделки без возможности восстановления!')) {
            this.trades = [];
            this.saveToLocalStorage();
            this.renderTrades();
            this.updateStats();
            if (this.chart) {
                this.chart.data.labels = [];
                this.chart.data.datasets[0].data = [];
                this.chart.update();
            }

            this.showNotification('🗑️ Все данные удалены', 'info');
        }
    }

    saveToLocalStorage() {
        localStorage.setItem('traderTrades', JSON.stringify(this.trades));
        console.log('Данные сохранены в localStorage, количество сделок:', this.trades.length);
    }

    resetStats() {
        const elements = [
            'totalProfit', 'totalLoss', 'totalBalance', 'winRate',
            'totalTrades', 'avgWin', 'avgLoss', 'bestStrategy',
            'worstStrategy', 'profitFactor', 'maxWinStreak', 'maxLossStreak'
        ];

        elements.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                if (id === 'winRate') element.textContent = '0%';
                else if (id === 'totalTrades') element.textContent = '0';
                else if (id === 'profitFactor') element.textContent = '0.00';
                else if (id.includes('max')) element.textContent = '0';
                else if (id.includes('Strategy')) element.textContent = '-';
                else element.textContent = '0 ₽';
            }
        });

        const strategyStatsEl = document.getElementById('strategyStats');
        if (strategyStatsEl) {
            strategyStatsEl.innerHTML = '';
        }
    }

    closeModal() {
        const modal = document.getElementById('editModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    showNotification(message, type = 'info') {
        // Создаем уведомление
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;

        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#2ecc71' : type === 'error' ? '#e74c3c' : '#3498db'};
            color: white;
            padding: 15px 25px;
            border-radius: 10px;
            display: flex;
            align-items: center;
            gap: 10px;
            z-index: 10000;
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
            animation: slideIn 0.3s ease;
        `;

        document.body.appendChild(notification);

        // Удаляем через 3 секунды
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);

        // Добавляем стили анимации
        if (!document.querySelector('#notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Вспомогательные методы
    formatDate(dateString) {
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('ru-RU');
        } catch (e) {
            return dateString;
        }
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'RUB',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        }).format(amount);
    }

    getStrategyName(strategy) {
        const names = {
            'gaps': 'Гэпы',
            'breakout': 'Пробой',
            'pullback': 'Откат',
            'trend': 'Тренд',
            'scalping': 'Скальпинг',
            'swing': 'Свинг',
            'other': 'Другая'
        };
        return names[strategy] || strategy;
    }

    getStrategyColor(strategy) {
        const colors = {
            'gaps': '#FF6384',
            'breakout': '#36A2EB',
            'pullback': '#FFCE56',
            'trend': '#4BC0C0',
            'scalping': '#9966FF',
            'swing': '#FF9F40',
            'other': '#C9CBCF'
        };
        return colors[strategy] || '#C9CBCF';
    }
}

// Инициализация при загрузке страницы
let traderDiary;

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM загружен, инициализируем дневник трейдера...');
    traderDiary = new TraderDiary();

    // Делаем глобально доступным для обработчиков в HTML
    window.traderDiary = traderDiary;

    // Тест: добавляем пример сделки если нет данных
    setTimeout(() => {
        const trades = JSON.parse(localStorage.getItem('traderTrades')) || [];
        if (trades.length === 0) {
            console.log('Нет данных, можно добавить пример сделки для теста');
        }
    }, 1000);
});

// Добавляем глобальные функции для кнопок в HTML
window.editTrade = function(id) {
    if (window.traderDiary) {
        window.traderDiary.editTrade(id);
    }
};

window.deleteTrade = function(id) {
    if (window.traderDiary) {
        window.traderDiary.deleteTrade(id);
    }
};