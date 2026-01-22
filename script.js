// Currency symbols mapping (using HTML entity codes)
const currencySymbols = {
    USD: '&#36;',           // $
    EUR: '&#8364;',         // €
    GBP: '&#163;',          // £
    INR: '&#8377;',         // ₹
    JPY: '&#165;',          // ¥
    AUD: 'A&#36;',          // A$
    CAD: 'C&#36;',          // C$
    CHF: 'CHF'
};

// Exchange rates (will be updated from API) - INR as base currency
let exchangeRates = {
    INR: 1,
    USD: 0.012,
    EUR: 0.011,
    GBP: 0.0095,
    JPY: 1.80,
    AUD: 0.0184,
    CAD: 0.0164,
    CHF: 0.0106
};

// Application State
const appState = {
    salary: 0,
    expenses: [],
    currentCurrency: 'INR',
    originalCurrency: 'INR',
    chart: null,
    baseExchangeRate: 1
};


const salaryInput = document.getElementById('salary-input');
const expenseForm = document.getElementById('expense-form');
const expenseNameInput = document.getElementById('expense-name');
const expenseAmountInput = document.getElementById('expense-amount');
const expenseMonthInput = document.getElementById('expense-month');
const expenseDateInput = document.getElementById('expense-date');
const expensesContainer = document.getElementById('expenses-container');
const totalSalaryDisplay = document.getElementById('total-salary');
const totalExpensesDisplay = document.getElementById('total-expenses');
const remainingBalanceDisplay = document.getElementById('balance-amount');
const balanceCard = document.querySelector('.balance-card');
const currencySelector = document.getElementById('currency-selector');
const downloadReportBtn = document.getElementById('download-report-btn');
const clearAllBtn = document.getElementById('clear-all-btn');
const budgetAlert = document.getElementById('budget-alert');
const currencySymbolElements = document.querySelectorAll('.currency-symbol');


document.addEventListener('DOMContentLoaded', () => {
    loadDataFromLocalStorage();
    setTodayDate();
    attachEventListeners();
    fetchExchangeRates();
    updateDisplay();
    initializeChart();
});

function setTodayDate() {
    const today = new Date().toISOString().split('T')[0];
    expenseDateInput.value = today;
}


function attachEventListeners() {
    salaryInput.addEventListener('change', handleSalaryChange);
    expenseForm.addEventListener('submit', handleAddExpense);
    currencySelector.addEventListener('change', handleCurrencyChange);
    downloadReportBtn.addEventListener('click', downloadPDF);
    clearAllBtn.addEventListener('click', clearAllData);
}



function handleSalaryChange(e) {
    const salary = parseFloat(e.target.value) || 0;
    appState.salary = Math.max(0, salary);
    appState.baseExchangeRate = 1;
    
    saveDataToLocalStorage();
    updateDisplay();
    updateChart();
    checkBudgetAlert();
}

function handleAddExpense(e) {
    e.preventDefault();
    
    const name = expenseNameInput.value.trim();
    const amount = parseFloat(expenseAmountInput.value) || 0;
    
    // Validation (Level 1)
    if (!name) {
        alert('Please enter an expense name!');
        expenseNameInput.focus();
        return;
    }
    
    if (amount <= 0) {
        alert('Please enter a positive amount!');
        expenseAmountInput.focus();
        return;
    }
    
    // Create expense object
    const expense = {
        id: Date.now(),
        name: name,
        amount: amount,
        month: expenseMonthInput.value,
        date: expenseDateInput.value
    };
    
    // Add to state
    appState.expenses.push(expense);
    
    // Clear inputs
    expenseNameInput.value = '';
    expenseAmountInput.value = '';
    
    // Update display
    saveDataToLocalStorage();
    updateDisplay();
    updateChart();
    checkBudgetAlert();
    
    expenseNameInput.focus();
}

function deleteExpense(id) {
    appState.expenses = appState.expenses.filter(exp => exp.id !== id);
    saveDataToLocalStorage();
    updateDisplay();
    updateChart();
    checkBudgetAlert();
}

function calculateTotals() {
    const totalExpenses = appState.expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const remainingBalance = appState.salary - totalExpenses;
    
    return {
        totalExpenses,
        remainingBalance
    };
}

function updateDisplay() {
    const { totalExpenses, remainingBalance } = calculateTotals();
    
    // Update salary
    const convertedSalary = appState.salary * appState.baseExchangeRate;
    totalSalaryDisplay.textContent = convertedSalary.toFixed(2);
    
    // Update expenses
    const convertedExpenses = totalExpenses * appState.baseExchangeRate;
    totalExpensesDisplay.textContent = convertedExpenses.toFixed(2);
    
    // Update balance
    const convertedBalance = remainingBalance * appState.baseExchangeRate;
    remainingBalanceDisplay.textContent = convertedBalance.toFixed(2);
    
    // Update balance color based on alert
    if (appState.salary > 0 && remainingBalance < appState.salary * 0.1) {
        balanceCard.classList.add('alert');
        remainingBalanceDisplay.classList.add('alert-text-red');
    } else {
        balanceCard.classList.remove('alert');
        remainingBalanceDisplay.classList.remove('alert-text-red');
    }
   

    renderExpensesList(totalExpenses);
}

function renderExpensesList(totalExpenses) {
    if (appState.expenses.length === 0) {
        expensesContainer.innerHTML = '<p class="empty-state">No expenses yet. Add one to get started!</p>';
        return;
    }
    
    // Sort by date (newest first)
    const sorted = [...appState.expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    expensesContainer.innerHTML = sorted
        .map(expense => `
            <div class="expense-item">
                <div class="expense-info">
                    <div class="expense-name">${escapeHtml(expense.name)}</div>
                    <div class="expense-date-info">${expense.date}</div>
                    <div class="expense-amount">
                        <span class="currency-symbol">${currencySymbols[appState.currentCurrency]}</span>
                        ${(expense.amount * appState.baseExchangeRate).toFixed(2)}
                    </div>
                </div>
                <div class="expense-actions">
                    <button class="delete-btn" onclick="deleteExpense(${expense.id})" title="Delete expense">
                        &#128465;
                    </button>
                </div>
            </div>
        `)
        .join('');
}

function saveDataToLocalStorage() {
    const data = {
        salary: appState.salary,
        expenses: appState.expenses,
        currency: appState.currentCurrency
    };
    localStorage.setItem('cashFlowData', JSON.stringify(data));
}

function loadDataFromLocalStorage() {
    const data = localStorage.getItem('cashFlowData');
    if (data) {
        try {
            const parsed = JSON.parse(data);
            appState.salary = parsed.salary || 0;
            appState.expenses = parsed.expenses || [];
            appState.currentCurrency = parsed.currency || 'USD';
            
            // Update inputs
            salaryInput.value = appState.salary;
            currencySelector.value = appState.currentCurrency;
        } catch (e) {
            console.error('Error loading data from localStorage:', e);
        }
    }
}

function initializeChart() {
    const ctx = document.getElementById('balance-chart')?.getContext('2d');
    if (!ctx) return;
    
    updateChart();
}

function updateChart() {
    const ctx = document.getElementById('balance-chart')?.getContext('2d');
    if (!ctx) return;
    
    const { totalExpenses, remainingBalance } = calculateTotals();
    
    // Convert for display
    const convertedExpenses = totalExpenses * appState.baseExchangeRate;
    const convertedBalance = Math.max(0, remainingBalance * appState.baseExchangeRate);
    
    // Destroy existing chart
    if (appState.chart) {
        appState.chart.destroy();
    }
    
    // Create new chart
    appState.chart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Remaining Balance', 'Total Expenses'],
            datasets: [{
                data: [convertedBalance, convertedExpenses],
                backgroundColor: [
                    '#4CAF50',
                    '#ff9a9e'
                ],
                borderColor: ['#45a049', '#fab1a0'],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        font: { size: 12 },
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const decodedSymbol = decodeEntityCode(currencySymbols[appState.currentCurrency]);
                            return context.label + ': ' + 
                                   decodedSymbol + 
                                   context.parsed.toFixed(2);
                        }
                    }
                }
            }
        }
    });
}



async function fetchExchangeRates() {
    try {
        // Using exchangerate-api.com free tier - fetch rates from INR
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/INR');
        if (response.ok) {
            const data = await response.json();
            exchangeRates = data.rates;
        }
    } catch (error) {
        console.warn('Could not fetch real-time exchange rates, using default rates:', error);
    }
}

function handleCurrencyChange(e) {
    const selectedCurrency = e.target.value;
    appState.currentCurrency = selectedCurrency;
    
    
    appState.baseExchangeRate = exchangeRates[selectedCurrency] || 1;
    
    
    updateCurrencySymbols();
    
    
    saveDataToLocalStorage();
    updateDisplay();
    updateChart();
}

function updateCurrencySymbols() {
    const symbol = currencySymbols[appState.currentCurrency];
    currencySymbolElements.forEach(el => {
        el.innerHTML = symbol;
    });
}

function checkBudgetAlert() {
    const { remainingBalance } = calculateTotals();
    
    if (appState.salary > 0 && remainingBalance < appState.salary * 0.1) {
        showBudgetAlert();
    } else {
        hideBudgetAlert();
    }
}

function showBudgetAlert() {
    budgetAlert.classList.remove('hidden');
}

function closeBudgetAlert() {
    budgetAlert.classList.add('hidden');
}

function hideBudgetAlert() {
    budgetAlert.classList.add('hidden');
}

function downloadPDF() {
    const { totalExpenses, remainingBalance } = calculateTotals();
    const convertedSalary = appState.salary * appState.baseExchangeRate;
    const convertedExpenses = totalExpenses * appState.baseExchangeRate;
    const convertedBalance = remainingBalance * appState.baseExchangeRate;
    
   
    const pdfCurrencySymbols = {
        USD: '&#36;',           // $
        EUR: '&#8364;',         // €
        GBP: '&#163;',          // £
        INR: 'Rs',              // Use Rs for INR (jsPDF doesn't support ₹)
        JPY: '&#165;',          // ¥
        AUD: 'A&#36;',          // A$
        CAD: 'C&#36;',          // C$
        CHF: 'CHF'
    };
    
    
    const decodedSymbol = (entityCode) => {
        if (entityCode === 'Rs') return 'Rs ';
        const textarea = document.createElement('textarea');
        textarea.innerHTML = entityCode;
        return textarea.value;
    };
    
    const symbol = decodedSymbol(pdfCurrencySymbols[appState.currentCurrency] || '&#36;');
    
    // Use jsPDF to create PDF directly
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    let yPosition = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Title
    doc.setFontSize(16);
    doc.text('Cash-Flow Report', pageWidth / 2, yPosition, { align: 'center' });
    
    // Date
    yPosition += 10;
    doc.setFontSize(10);
    doc.text('Generated on ' + new Date().toLocaleString(), pageWidth / 2, yPosition, { align: 'center' });
    
    // Summary Section
    yPosition += 15;
    doc.setFontSize(12);
    doc.setTextColor(102, 126, 234);
    doc.text('Summary:', 20, yPosition);
    
    yPosition += 8;
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    doc.text('Total Salary: ' + symbol + convertedSalary.toFixed(2), 25, yPosition);
    
    yPosition += 7;
    doc.text('Total Expenses: ' + symbol + convertedExpenses.toFixed(2), 25, yPosition);
    
    yPosition += 7;
    if (convertedBalance < appState.salary * 0.1) {
        doc.setTextColor(244, 67, 54);
    }
    doc.text('Remaining Balance: ' + symbol + convertedBalance.toFixed(2), 25, yPosition);
    
    
    yPosition += 15;
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setTextColor(102, 126, 234);
    doc.text('Expense Details:', 20, yPosition);
    
    yPosition += 10;
    
    if (appState.expenses.length > 0) {
        
        doc.setFontSize(10);
        doc.setTextColor(255, 255, 255);
        doc.setFillColor(102, 126, 234);
        doc.rect(20, yPosition - 5, pageWidth - 40, 6, 'F');
        doc.text('Expense Name', 25, yPosition);
        doc.text('Amount', pageWidth - 40, yPosition);
        
        yPosition += 8;
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(9);
        
       
        appState.expenses.forEach((exp, index) => {
            if (yPosition > 270) {
                doc.addPage();
                yPosition = 20;
            }
            
            
            if (index % 2 === 0) {
                doc.setFillColor(249, 249, 249);
                doc.rect(20, yPosition - 5, pageWidth - 40, 6, 'F');
            }
            
            doc.text(exp.name.substring(0, 30), 25, yPosition);
            doc.text(symbol + (exp.amount * appState.baseExchangeRate).toFixed(2), pageWidth - 40, yPosition);
            yPosition += 7;
        });
    } else {
        doc.setFontSize(10);
        doc.text('No expenses recorded.', 25, yPosition);
    }
    
    
    yPosition += 10;
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text('This report was generated using the Cash-Flow Tracker', pageWidth / 2, yPosition, { align: 'center' });
    
    // Save PDF
    doc.save('cash-flow-report.pdf');
}

function clearAllData() {
    if (confirm('Are you sure you want to delete all data? This cannot be undone.')) {
        appState.salary = 0;
        appState.expenses = [];
        appState.currentCurrency = 'USD';
        appState.baseExchangeRate = 1;
        
        salaryInput.value = '';
        expenseNameInput.value = '';
        expenseAmountInput.value = '';
        currencySelector.value = 'INR';
        
        localStorage.removeItem('cashFlowData');
        updateDisplay();
        updateChart();
        hideBudgetAlert();
        
        alert('All data has been cleared!');
    }
}


function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

function decodeEntityCode(entity) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = entity;
    return textarea.value;
}
