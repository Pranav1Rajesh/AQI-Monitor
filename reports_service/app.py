import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from fpdf import FPDF
import io
import os
import logging
import random
import traceback
from datetime import datetime
from flask import Flask, request, send_file
from flask_cors import CORS

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

def get_aqi_color(aqi):
    """Returns hex color based on AQI value for pollutants and overview."""
    try:
        val = float(aqi)
        if val <= 50: return '#009966'
        if val <= 100: return '#ffde33'
        if val <= 150: return '#ff9933'
        if val <= 200: return '#cc0033'
        if val <= 300: return '#660099'
        return '#7e0023'
    except:
        return '#555555'

def create_plot(title, labels, values, base_color, chart_type='bar', figsize=(7, 3.5), is_pollutant=False):
    """Creates a high-quality plot. For line charts, uses index-based X to prevent horizontal jumping."""
    try:
        plt.clf()
        fig, ax = plt.subplots(figsize=figsize)
        
        if chart_type == 'bar':
            if is_pollutant:
                # Color bars individually by their dynamic AQI severity
                colors = [get_aqi_color(v) for v in values]
                ax.bar(labels, values, color=colors, edgecolor='black', linewidth=0.5)
            else:
                ax.bar(labels, values, color=base_color, alpha=0.8)
        
        elif chart_type == 'line':
            # ENFORCED LINEARITY: We use range(len) as X values so the line CANNOT physically go backwards.
            # This completely eliminates "intersected" or "zigzag" artifacts caused by unsorted time labels.
            x_vals = list(range(len(labels)))
            
            # Plot the line and markers
            ax.plot(x_vals, values, marker='o', markersize=4, color=base_color, linewidth=2, linestyle='-')
            
            # Professionally shade the area under the curve
            ax.fill_between(x_vals, values, color=base_color, alpha=0.1)
            
            # Set the ticks to the indices and use the provided labels for text
            ax.set_xticks(x_vals)
            
            # Reduce density of labels if they are too crowded
            display_labels = []
            step = max(1, len(labels) // 12) # Aim for ~12 labels max
            for i, label in enumerate(labels):
                if i % step == 0:
                    display_labels.append(str(label))
                else:
                    display_labels.append("")
            
            ax.set_xticklabels(display_labels, rotation=45, ha='right', fontsize=8)

        ax.set_title(title, fontweight='bold', pad=15, fontsize=11)
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        plt.grid(axis='y', linestyle='--', alpha=0.3)
        plt.tight_layout()
        
        img_buf = io.BytesIO()
        plt.savefig(img_buf, format='png', dpi=120)
        plt.close(fig)
        img_buf.seek(0)
        return img_buf
    except Exception as e:
        logger.error(f"Plotting Error ({title}): {str(e)}")
        return None

class PDF(FPDF):
    def header(self):
        if self.page_no() == 1:
            self.set_font('helvetica', 'B', 16)
            self.set_text_color(40, 40, 40)
            self.cell(0, 10, 'AIR QUALITY ANALYSIS REPORT', 0, 1, 'C')
            self.ln(5)

    def footer(self):
        self.set_y(-15)
        self.set_font('helvetica', 'I', 8)
        self.set_text_color(160, 160, 160)
        self.cell(0, 10, f'Page {self.page_no()} - AQI Monitor', 0, 0, 'C')

@app.route('/generate_report', methods=['POST'])
def generate_report():
    try:
        data = request.json
        if not data: return {"error": "Missing Data"}, 400
        
        city_name = str(data.get('name', 'Unknown'))
        current_aqi = data.get('aqi', 0)
        pollutants = data.get('pollutants', {})
        history_today = data.get('history_today', [])
        history_week = data.get('history_week', [])
        history_month = data.get('history_month', [])
        
        logger.info(f"Generating Final Report for {city_name}...")
        
        pdf = PDF()
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()
        
        # 1. Headline
        pdf.set_font('helvetica', 'B', 28)
        pdf.cell(0, 20, city_name, 0, 1, 'L')
        pdf.set_font('helvetica', '', 10)
        pdf.set_text_color(100, 100, 100)
        pdf.cell(0, 5, f"Report Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", 0, 1, 'L')
        pdf.ln(10)
        
        # 2. Main Stats (Color Themed)
        status_color = get_aqi_color(current_aqi)
        r = int(status_color[1:3], 16)
        g = int(status_color[3:5], 16)
        b = int(status_color[5:7], 16)
        pdf.set_fill_color(r, g, b)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font('helvetica', 'B', 16)
        pdf.cell(0, 15, f"  CURRENT AQI: {current_aqi}", 0, 1, 'L', fill=True)
        pdf.ln(8)
        
        # 3. Dynamic Pollutant Chart
        p_labels, p_values = [], []
        if pollutants:
            # Filter and sort
            items = []
            for k, v in pollutants.items():
                val = v['v'] if isinstance(v, dict) and 'v' in v else v
                try: items.append((k.upper(), float(val)))
                except: continue
            items.sort(key=lambda x: x[1], reverse=True)
            p_labels = [x[0] for x in items]
            p_values = [x[1] for x in items]
            
        if p_labels:
            pdf.set_text_color(0, 0, 0)
            pdf.set_font('helvetica', 'B', 14)
            pdf.cell(0, 10, "Pollutant Severity Analysis", 0, 1, 'L')
            p_buf = create_plot("Individual Pollutant Levels", p_labels, p_values, status_color, 'bar', is_pollutant=True)
            if p_buf:
                pdf.image(p_buf, x=10, w=190)
                pdf.ln(5)

        # 4. History Pages (Linear Trends)
        trends = [
            ("Today's Hourly Trend", history_today, '#007bff'),
            ("Weekly Trend (Last 7 Days)", history_week, '#28a745'),
            ("Monthly Trend (Last 30 Days)", history_month, '#ff9933')
        ]
        
        for title, h_list, color in trends:
            if h_list:
                pdf.add_page()
                pdf.set_text_color(0, 0, 0)
                pdf.set_font('helvetica', 'B', 16)
                pdf.cell(0, 10, title, 0, 1, 'L')
                pdf.ln(5)
                
                l = [str(i.get('label', '')) for i in h_list]
                v = [float(i.get('aqi', 0)) for i in h_list]
                
                h_buf = create_plot(title, l, v, color, 'line')
                if h_buf:
                    pdf.image(h_buf, x=10, w=190)

        # Delivery
        pdf_bytes = pdf.output(dest='S')
        if isinstance(pdf_bytes, str): pdf_bytes = pdf_bytes.encode('latin-1')
        return send_file(io.BytesIO(pdf_bytes), mimetype='application/pdf', as_attachment=True, download_name="AQI_Report.pdf")
        
    except Exception as e:
        logger.error(traceback.format_exc())
        return {"error": str(e)}, 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5001, debug=False)
