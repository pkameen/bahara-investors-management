import React, { useState, useMemo } from 'react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(val || 0);
};

const SalesReport = ({ transactions, investors }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterInvestor, setFilterInvestor] = useState('');
    const [expandedSales, setExpandedSales] = useState({});

    const toggleExpand = (id) => {
        setExpandedSales(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const filteredTransactions = useMemo(() => {
        return transactions.filter(tx => {
            const matchesSearch = tx.saleId?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesInvestor = filterInvestor ? tx.allocations?.some(a => a.investorId === filterInvestor) : true;
            return matchesSearch && matchesInvestor;
        }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }, [transactions, searchTerm, filterInvestor]);

    // Summary Calculations
    const summary = useMemo(() => {
        return filteredTransactions.reduce((acc, tx) => {
            acc.totalTurnover += parseFloat(tx.invoiceAmount || 0);
            acc.totalNetProfit += parseFloat(tx.netProfit || 0);
            acc.companyProfit += parseFloat(tx.retainedCompanyProfit || 0);
            acc.investorProfit += tx.allocations?.reduce((sum, a) => sum + parseFloat(a.profitEarned || 0), 0) || 0;
            acc.distributedProfit += tx.allocations?.reduce((sum, a) => sum + parseFloat(a.paidAmount || 0), 0) || 0;
            acc.pendingProfit += tx.allocations?.reduce((sum, a) => sum + parseFloat(a.pendingAmount || 0), 0) || 0;
            return acc;
        }, { totalTurnover: 0, totalNetProfit: 0, companyProfit: 0, investorProfit: 0, distributedProfit: 0, pendingProfit: 0 });
    }, [filteredTransactions]);

    const generatePDF = () => {
        const doc = new jsPDF('landscape');
        
        // Header
        doc.setFontSize(22);
        doc.setTextColor(6, 78, 59); // Primary Emerald
        doc.text("Investment Management System", 14, 20);
        
        doc.setFontSize(14);
        doc.setTextColor(100);
        doc.text("Complete Sales & Allocation History Report", 14, 30);
        
        doc.setFontSize(10);
        doc.text(`Generated Date: ${new Date().toLocaleDateString()}`, 14, 38);
        doc.text(`Total Records: ${filteredTransactions.length}`, 14, 44);

        // Summary Table
        doc.autoTable({
            startY: 50,
            headStyles: { fillColor: [6, 78, 59] },
            head: [['Total Turnover', 'Total Net Profit', 'Company Profit', 'Investor Profit', 'Profit Distributed', 'Pending Profit']],
            body: [[
                formatCurrency(summary.totalTurnover),
                formatCurrency(summary.totalNetProfit),
                formatCurrency(summary.companyProfit),
                formatCurrency(summary.investorProfit),
                formatCurrency(summary.distributedProfit),
                formatCurrency(summary.pendingProfit)
            ]],
            theme: 'grid'
        });

        // Detailed Transactions
        let finalY = doc.previousAutoTable.finalY + 15;
        
        filteredTransactions.forEach((tx) => {
            if (finalY > 170) {
                doc.addPage();
                finalY = 20;
            }

            doc.setFontSize(12);
            doc.setTextColor(0);
            doc.text(`Sale ID: ${tx.saleId} | Date: ${new Date(tx.timestamp).toLocaleDateString()}`, 14, finalY);
            finalY += 6;

            // Tx Financials
            doc.autoTable({
                startY: finalY,
                headStyles: { fillColor: [217, 119, 6], textColor: [255,255,255] }, // Amber
                head: [['Purchase Cost', 'Invoice Amt', 'Company Cash Used', 'Total Expenses', 'Net Profit', 'Company Share']],
                body: [[
                    formatCurrency(tx.actualPurchaseCost),
                    formatCurrency(tx.invoiceAmount),
                    formatCurrency(tx.companyMoneyUsed),
                    formatCurrency(tx.expenses?.reduce((s, e) => s + parseFloat(e.amount || 0), 0) || 0),
                    formatCurrency(tx.netProfit),
                    formatCurrency(tx.retainedCompanyProfit)
                ]],
                theme: 'grid',
                margin: { bottom: 5 }
            });
            
            finalY = doc.previousAutoTable.finalY + 5;

            // Allocations
            if (tx.allocations && tx.allocations.length > 0) {
                const allocBody = tx.allocations.map(a => [
                    a.investorName,
                    formatCurrency(a.amountUsed),
                    `${a.profitPercentage}%`,
                    formatCurrency(a.profitEarned),
                    formatCurrency(a.paidAmount),
                    formatCurrency(a.pendingAmount)
                ]);

                doc.autoTable({
                    startY: finalY,
                    headStyles: { fillColor: [243, 244, 246], textColor: [0,0,0], fontStyle: 'bold' },
                    head: [['Investor', 'Amount Used', 'Share %', 'Profit Earned', 'Amount Paid', 'Pending Left']],
                    body: allocBody,
                    theme: 'grid'
                });
                finalY = doc.previousAutoTable.finalY + 15;
            } else {
                finalY += 10;
            }
        });

        doc.save("Investment_Sales_Report.pdf");
    };

    return (
        <div className="space-y-6 pb-12 font-sans px-4 sm:px-0">
            {/* Header Area */}
            <div className="bg-gradient-to-r from-[#064e3b] to-[#047857] p-5 sm:p-8 rounded-2xl sm:rounded-3xl shadow-lg text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-4 sm:gap-6">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#fef3c7] tracking-tight">Complete Sales History</h1>
                    <p className="text-xs sm:text-sm text-[#d1fae5] mt-1.5 opacity-90 font-medium">Deep financial reporting and allocation breakdowns.</p>
                </div>
                <button onClick={generatePDF} className="w-full md:w-auto justify-center bg-[#fef3c7] text-[#064e3b] hover:bg-white font-bold py-3 px-6 rounded-xl shadow-md transition-all flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                    Download PDF Report
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 border-l-4 border-l-blue-500">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Sales Count</p>
                    <p className="text-3xl font-black text-gray-900 mt-2">{filteredTransactions.length}</p>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 border-l-4 border-l-green-500">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Turnover</p>
                    <p className="text-2xl font-black text-gray-900 mt-2">{formatCurrency(summary.totalTurnover)}</p>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 border-l-4 border-l-[#d97706]">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Company Retained Profit</p>
                    <p className="text-2xl font-black text-gray-900 mt-2">{formatCurrency(summary.companyProfit)}</p>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 border-l-4 border-l-purple-500">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Investor Profit</p>
                    <p className="text-2xl font-black text-gray-900 mt-2">{formatCurrency(summary.investorProfit)}</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1.5">Search Sale ID</label>
                    <input type="text" placeholder="e.g. SHP-1001" className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-[#064e3b] outline-none transition-all" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <div className="flex-1">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1.5">Filter by Investor</label>
                    <select className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-[#064e3b] outline-none transition-all bg-white" value={filterInvestor} onChange={e => setFilterInvestor(e.target.value)}>
                        <option value="">All Investors</option>
                        {investors.map(inv => (
                            <option key={inv.id} value={inv.id}>{inv.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Sale Detailed Cards */}
            <div className="space-y-6">
                {filteredTransactions.length === 0 ? (
                    <div className="text-center py-16 bg-white rounded-2xl border border-gray-200">
                        <p className="text-gray-400 font-bold text-lg">No sales match your search criteria.</p>
                    </div>
                ) : (
                    filteredTransactions.map((tx) => {
                        const isExpanded = !!expandedSales[tx.id || tx.saleId];
                        const actualCost = parseFloat(tx.actualPurchaseCost || 0);
                        const invoiceAmt = parseFloat(tx.invoiceAmount || 0);
                        const expenses = tx.expenses?.reduce((s, e) => s + parseFloat(e.amount || 0), 0) || 0;
                        const grossProfit = invoiceAmt - actualCost;
                        const netProfit = parseFloat(tx.netProfit || 0);
                        const companyRetained = parseFloat(tx.retainedCompanyProfit || 0);
                        const companyUsed = parseFloat(tx.companyMoneyUsed || 0);
                        const companyPercentage = netProfit > 0 ? ((companyRetained / netProfit) * 100).toFixed(1) : "0.0";
                        const companyUsedPercentage = actualCost > 0 ? ((companyUsed / actualCost) * 100).toFixed(1) : "0.0";

                        return (
                            <div key={tx.id || tx.saleId} className="bg-white rounded-2xl shadow-sm hover:shadow-md border border-gray-200 overflow-hidden transition-all duration-300">
                                {/* Collapsed Header */}
                                <div onClick={() => toggleExpand(tx.id || tx.saleId)} className="p-4 sm:p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 cursor-pointer bg-gradient-to-r from-gray-50 to-white hover:bg-gray-50 transition-colors">
                                    <div>
                                        <div className="flex items-center gap-3 mb-1">
                                            <h3 className="text-lg font-black text-gray-900">{tx.saleId || 'Unnamed Sale'}</h3>
                                            <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                                {new Date(tx.timestamp).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500 font-medium">Investors Invovled: {tx.allocations?.length || 0}</p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-4 sm:gap-6 w-full md:w-auto">
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Turnover</p>
                                            <p className="text-base font-black text-gray-800">{formatCurrency(invoiceAmt)}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Net Profit</p>
                                            <p className="text-base font-black text-green-600">{formatCurrency(netProfit)}</p>
                                        </div>
                                        <button className="text-[#064e3b] font-bold ml-auto md:ml-4 bg-green-50 px-3 py-2 rounded-lg text-sm">
                                            {isExpanded ? 'Hide Details' : 'View Details'}
                                        </button>
                                    </div>
                                </div>

                                {/* Expanded Details */}
                                {isExpanded && (
                                    <div className="p-4 sm:p-6 border-t border-gray-100">
                                        
                                        {/* Business Economics Row */}
                                        <h4 className="text-xs font-black text-[#064e3b] uppercase tracking-wider border-b pb-2 mb-4">Shipment Economics</h4>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                                            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                                                <p className="text-[10px] text-gray-500 font-bold uppercase">Actual Cost</p>
                                                <p className="text-lg font-black text-gray-800">{formatCurrency(actualCost)}</p>
                                            </div>
                                            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                                                <p className="text-[10px] text-gray-500 font-bold uppercase">Total Expenses</p>
                                                <p className="text-lg font-black text-red-600">{formatCurrency(expenses)}</p>
                                            </div>
                                            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                                                <p className="text-[10px] text-gray-500 font-bold uppercase">Gross Profit</p>
                                                <p className="text-lg font-black text-gray-800">{formatCurrency(grossProfit)}</p>
                                            </div>
                                            <div className="bg-green-50 p-4 rounded-xl border border-green-100">
                                                <p className="text-[10px] text-green-700 font-bold uppercase">Final Net Profit</p>
                                                <p className="text-lg font-black text-green-700">{formatCurrency(netProfit)}</p>
                                            </div>
                                        </div>

                                        {/* Company Breakdown */}
                                        <h4 className="text-xs font-black text-[#064e3b] uppercase tracking-wider border-b pb-2 mb-4">Company Allocation</h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                                            <div className="border border-purple-100 p-4 rounded-xl bg-purple-50 flex justify-between items-center">
                                                <div>
                                                    <p className="text-[10px] text-purple-600 font-bold uppercase">Company Cash Used</p>
                                                    <p className="text-lg font-black text-purple-900">{formatCurrency(companyUsed)}</p>
                                                </div>
                                                <span className="text-purple-700 font-bold text-sm bg-purple-200 px-2 py-1 rounded">{companyUsedPercentage}%</span>
                                            </div>
                                            <div className="border border-[#fef3c7] p-4 rounded-xl bg-amber-50 flex justify-between items-center sm:col-span-2">
                                                <div>
                                                    <p className="text-[10px] text-amber-700 font-bold uppercase">Company Retained Earnings</p>
                                                    <p className="text-lg font-black text-amber-900">{formatCurrency(companyRetained)}</p>
                                                </div>
                                                <span className="text-amber-800 font-bold text-sm bg-amber-200 px-2 py-1 rounded">{companyPercentage}% Profit Share</span>
                                            </div>
                                        </div>

                                        {/* Investor Breakdown */}
                                        <h4 className="text-xs font-black text-[#064e3b] uppercase tracking-wider border-b pb-2 mb-4">Investor Breakdowns</h4>
                                        {tx.allocations && tx.allocations.length > 0 ? (
                                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                                {tx.allocations.map((alloc, idx) => {
                                                    const invUsed = parseFloat(alloc.amountUsed || 0);
                                                    const invPercent = actualCost > 0 ? ((invUsed / actualCost) * 100).toFixed(1) : "0.0";
                                                    const pEarned = parseFloat(alloc.profitEarned || 0);
                                                    const pPaid = parseFloat(alloc.paidAmount || 0);
                                                    const pPending = parseFloat(alloc.pendingAmount || 0);
                                                    
                                                    let statusText = "Pending";
                                                    let statusColor = "bg-red-100 text-red-700";
                                                    if (pPaid >= (pEarned + parseFloat(alloc.previousPending || 0)) && pPaid > 0) {
                                                        statusText = "Fully Paid";
                                                        statusColor = "bg-green-100 text-green-700";
                                                    } else if (pPaid > 0) {
                                                        statusText = "Partial Paid";
                                                        statusColor = "bg-yellow-100 text-yellow-700";
                                                    }

                                                    // Find active total investment from the main investors array to show current state
                                                    const activeInvData = investors.find(i => i.id === alloc.investorId);

                                                    return (
                                                        <div key={idx} className="border border-gray-200 rounded-xl p-0 overflow-hidden flex flex-col">
                                                            <div className="bg-gray-100 p-3 flex justify-between items-center border-b border-gray-200">
                                                                <h5 className="font-bold text-gray-800 flex items-center gap-2">
                                                                    <div className="w-6 h-6 bg-[#064e3b] text-white rounded-full flex items-center justify-center text-xs">{alloc.investorName.charAt(0)}</div>
                                                                    {alloc.investorName}
                                                                </h5>
                                                                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${statusColor}`}>{statusText}</span>
                                                            </div>
                                                            
                                                            <div className="p-4 grid grid-cols-2 gap-y-4 gap-x-2">
                                                                <div>
                                                                    <p className="text-[10px] text-gray-400 font-bold uppercase">Current Investment</p>
                                                                    <p className="font-bold text-gray-800">{formatCurrency(activeInvData?.activeBalance)}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-[10px] text-gray-400 font-bold uppercase">Capital Used</p>
                                                                    <p className="font-bold text-blue-700">{formatCurrency(invUsed)} <span className="text-xs bg-blue-100 px-1 rounded text-blue-800 ml-1">{invPercent}%</span></p>
                                                                </div>
                                                                
                                                                <div className="col-span-2 border-t border-dashed border-gray-200 pt-3 mt-1 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-2">
                                                                    <div>
                                                                        <p className="text-[10px] text-gray-400 font-bold uppercase">Profit Earned</p>
                                                                        <p className="font-bold text-green-600">{formatCurrency(pEarned)} <span className="text-xs text-gray-500 font-medium">({alloc.profitPercentage}%)</span></p>
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[10px] text-gray-400 font-bold uppercase">Profit Paid</p>
                                                                        <p className="font-bold text-gray-800">{formatCurrency(pPaid)}</p>
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[10px] text-gray-400 font-bold uppercase">New Pending Left</p>
                                                                        <p className="font-bold text-orange-600">{formatCurrency(pPending)}</p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-gray-500 italic">No investors allocated in this sale.</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};

export default SalesReport;