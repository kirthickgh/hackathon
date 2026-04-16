from fpdf import FPDF

class PDF(FPDF):
    def header(self):
        self.set_font('Arial', 'B', 16)
        self.cell(0, 10, 'Sample Business Financial Report', 0, 1, 'C')
        self.ln(10)

    def chapter_title(self, title):
        self.set_font('Arial', 'B', 12)
        self.cell(0, 10, title, 0, 1, 'L')
        self.ln(4)

    def chapter_body(self, body):
        self.set_font('Arial', '', 10)
        self.multi_cell(0, 10, body)
        self.ln()

pdf = PDF()
pdf.add_page()

pdf.chapter_title('Executive Summary')
pdf.chapter_body('This report summarizes the financial performance for the month of March 2026. Data extracted from primary ledgers.')

pdf.chapter_title('Financial Metrics')
pdf.chapter_body('''Below are the core monthly figures requested for diagnostic analysis:

Total Sales: $85,000.00
Operating Costs: $62,500.00
Stock Value: $45,000.00
Cash on Hand: $120,000.00
''')

pdf.chapter_title('Notes')
pdf.chapter_body('Numbers reflect a 12% growth in revenue compared to previous term. Inventory turnover is within normal range but increasing.')

pdf.output('sample_business_record.pdf')
print("Sample PDF generated successfully: sample_business_record.pdf")
