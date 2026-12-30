import { tournamentHero } from '../../lib/tournamentHeroes'
import alfa_romeo_default from '../../assets/brands/alfa-romeo.png'
import honda_default from '../../assets/brands/honda.png'
import peugeot_default from '../../assets/brands/peugeot.png'
import audi_default from '../../assets/brands/audi.png'
import ford_default from '../../assets/brands/ford.png'
import toyota_default from '../../assets/brands/toyota.png'
import amg_default from '../../assets/brands/amg.png'
import hyundai_default from '../../assets/brands/hyundai.png'
import renault_default from '../../assets/brands/renault.png'
import opel_default from '../../assets/brands/opel.png'
import bmw_default from '../../assets/brands/bmw.png'
import lotus_default from '../../assets/brands/lotus.png'
import mclaren_default from '../../assets/brands/mclaren.png'
import porsche_default from '../../assets/brands/porsche.png'
import ferrari_default from '../../assets/brands/ferrari.png'
import lamborghini_default from '../../assets/brands/lamborghini.png'
import pagani_default from '../../assets/brands/pagani.png'
import nissan_default from '../../assets/brands/nissan.png'
import volkswagen_default from '../../assets/brands/volkswagen.png'
import { motion } from 'framer-motion'
import { useCalm } from '../../lib/motion'
import { Lock } from 'lucide-react'
export var BRAND_LOGOS = {
  "club-alfa-romeo": alfa_romeo_default,
  "club-honda": honda_default,
  "club-peugeot": peugeot_default,
  "club-audi": audi_default,
  "club-ford": ford_default,
  "club-toyota": toyota_default,
  "club-mercedes": amg_default,
  "club-hyundai": hyundai_default,
  "club-renault": renault_default,
  "club-opel": opel_default,
  "club-bmw": bmw_default,
  "club-lotus": lotus_default,
  "club-mclaren": mclaren_default,
  "club-porsche": porsche_default,
  "club-ferrari": ferrari_default,
  "club-lamborghini": lamborghini_default,
  "club-pagani": pagani_default,
  "club-nissan": nissan_default,
  vwclub: volkswagen_default,
  "brand-abarth": new URL('../../assets/brands/abarth.png', import.meta.url).href,
  "brand-fiat": new URL('../../assets/brands/fiat.svg', import.meta.url).href,
  "brand-mini": new URL('../../assets/brands/mini.png', import.meta.url).href,
  "brand-mazda": "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3csvg%20xmlns='http://www.w3.org/2000/svg'%20xml:space='preserve'%20width='850.457'%20height='144.449'%20viewBox='0%200%20225.017%2038.219'%3e%3cpath%20fill='%230080c5'%20d='M60.452%200v10.293h20.83c4.652.033%205.479%201.514%205.479%202.953v.695H71.7c-3.385%200-4.517.209-6.155.624-1.639.416-2.625.84-3.714%201.713-1.16.93-1.977%202.03-2.535%203.528-.442%201.188-.869%203.243-.955%204.885l.015-12.382c0-2.01-.275-3.832-.858-5.398-.582-1.566-1.472-2.876-2.699-3.86-1.282-1.027-2.535-1.774-4.464-2.264-1.93-.49-4.535-.722-8.52-.722H0v38.15h13.195V10.96h9.688v27.253H35.95V10.961h5.023c3.997%200%204.386%201.816%204.498%205.313v21.94h12.854l.013-10.872c.087%201.66.62%203.79%201.074%205.008.557%201.498%201.375%202.598%202.535%203.528%201.089.873%202.075%201.297%203.713%201.713%201.638.416%202.77.623%206.156.623h33.778L141.85%209.638v28.576h23.126c5.285%200%2011.661.288%2015.633-3.684%201.964-1.964%202.945-4.622%203.437-7.743l.023-.15v.257c0%201.706.342%203.71.865%205.117.59%201.585%201.455%202.748%202.682%203.732%201.152.924%202.195%201.372%203.928%201.812%201.733.44%205.918.66%209.499.66h23.974V13.418c0-2.172-.299-4.141-.928-5.833-.63-1.693-1.44-3.181-2.917-4.365-1.385-1.11-2.74-1.786-4.825-2.315-2.085-.53-4.9-.906-9.207-.906h-21.166v10.293h21.299c4.457.032%204.95%201.873%204.95%202.692v.956h-14.999c-3.385%200-4.517.209-6.156.624-1.638.416-2.624.84-3.713%201.713-1.16.93-1.756%202.03-2.314%203.528a14.4%2014.4%200%200%200-.526%201.869c.016-.526.022-.97.022-1.277v-2.516c0-6.617-1.186-11.128-3.928-13.87-2.698-2.698-7.32-3.947-15.632-3.947h-29.853l-35.63%2028.539V12.417c0-2.01-.276-3.832-.859-5.398-.583-1.566-1.333-2.943-2.699-4.038-1.282-1.028-2.535-1.653-4.464-2.143C89.542.348%2086.937%200%2082.952%200Zm41.075.065v10.896h15.557L130.808.065Zm53.085%2010.896h10.767c5.913%200%206.364%203.462%206.364%208.18%200%204.716-.451%208.177-6.364%208.177h-10.767Zm-81.109%2011.9h13.258v5.51H74.583c-3.385%200-3.918-1.258-3.918-2.957%200-1.354.803-2.521%202.838-2.554zm126.555%200h12.164v5.51h-12.208c-3.385%200-3.628-1.258-3.628-2.957%200-1.354.543-2.554%203.672-2.554zm-76.084%204.457-14.097%2010.896h29.38V27.318Z'%20paint-order='fill%20markers%20stroke'/%3e%3c/svg%3e",
  "brand-jaguar": new URL('../../assets/brands/jaguar.png', import.meta.url).href,
  "brand-aston": new URL('../../assets/brands/aston-martin.png', import.meta.url).href,
  "brand-chevrolet": new URL('../../assets/brands/chevrolet.svg', import.meta.url).href,
  "brand-subaru": new URL('../../assets/brands/subaru.png', import.meta.url).href,
  "brand-citroen": new URL('../../assets/brands/citroen.png', import.meta.url).href,
  "brand-skoda": new URL('../../assets/brands/skoda.svg', import.meta.url).href,
  "brand-volvo": "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3c!--%20Created%20with%20Inkscape%20(http://www.inkscape.org/)%20--%3e%3csvg%20xmlns:svg='http://www.w3.org/2000/svg'%20xmlns='http://www.w3.org/2000/svg'%20version='1.0'%20width='800'%20height='110.066'%20viewBox='0%200%20800%20110.066'%20id='svg2'%20xml:space='preserve'%3e%3cdefs%20id='defs23'%20/%3e%3cg%20style='display:none'%20id='Grade'%3e%3c/g%3e%3cg%20id='Camada_1'%3e%3c/g%3e%3cg%20id='Área_de_trabalho'%3e%3c/g%3e%3cg%20id='Linhas-guia'%3e%3c/g%3e%3cg%20id='Page_1'%3e%3cg%20id='Camada_1_1_'%3e%3cg%20id='g10'%3e%3cpolygon%20points='0,4.723%200,19.33%2023.959,19.33%2070.846,107.261%20128.543,107.261%20175.43,19.184%20199.385,19.033%20199.437,4.723%20127.761,4.723%20127.761,19.083%20146.849,19.083%20113.74,81.595%2077.933,19.301%20104.05,19.184%20104.004,4.723%200,4.723%20'%20style='fill:%230d3896;fill-rule:evenodd'%20id='polygon12'%20/%3e%3cpolygon%20points='462.405,4.723%20462.405,19.33%20486.357,19.33%20533.245,107.261%20590.944,107.261%20637.831,19.184%20661.789,19.033%20661.832,4.723%20590.169,4.723%20590.169,19.083%20609.249,19.083%20576.141,81.595%20540.33,19.301%20566.455,19.184%20566.406,4.723%20462.405,4.723%20'%20style='fill:%230d3896;fill-rule:evenodd'%20id='polygon14'%20/%3e%3cpath%20d='M%20344.515,4.723%20L%20344.515,19.33%20L%20368.47,19.33%20L%20368.51,91.118%20L%20343.255,91.118%20L%20343.255,107.119%20L%20368.527,107.262%20L%20488.139,107.262%20L%20488.139,59.532%20L%20472.558,59.532%20C%20471.704,84.803%20449.782,91.152%20440.548,91.152%20C%20432.087,91.152%20415.693,91.119%20415.693,91.119%20L%20415.693,19.301%20L%20439.288,19.183%20L%20439.256,4.722%20L%20344.515,4.722%20L%20344.515,4.723%20z%20'%20style='fill:%230d3896;fill-rule:evenodd'%20id='path16'%20/%3e%3cpath%20d='M%20262.808,94.13%20C%20248.453,94.13%20236.822,76.935%20236.822,55.713%20C%20236.822,34.486%20248.453,17.278%20262.808,17.278%20C%20277.159,17.278%20288.794,34.486%20288.794,55.713%20C%20288.794,76.935%20277.159,94.13%20262.808,94.13%20L%20262.808,94.13%20z%20M%20263.864,1.777%20C%20223.144,1.777%20190.135,26.024%20190.135,55.922%20C%20190.135,85.822%20223.143,110.066%20263.864,110.066%20C%20304.581,110.066%20337.595,85.822%20337.595,55.922%20C%20337.595,26.024%20304.581,1.777%20263.864,1.777%20L%20263.864,1.777%20z%20'%20style='fill:%230d3896;fill-rule:evenodd'%20id='path18'%20/%3e%3cpath%20d='M%20725.215,93.857%20C%20710.865,93.857%20699.235,76.377%20699.235,54.804%20C%20699.235,33.239%20710.866,15.755%20725.215,15.755%20C%20739.567,15.755%20751.195,33.239%20751.195,54.804%20C%20751.196,76.376%20739.567,93.857%20725.215,93.857%20L%20725.215,93.857%20z%20M%20726.276,0%20C%20685.547,0%20652.548,24.642%20652.548,55.028%20C%20652.548,85.413%20685.546,110.05%20726.276,110.05%20C%20766.99,110.05%20800,85.413%20800,55.028%20C%20800,24.642%20766.99,0%20726.276,0%20L%20726.276,0%20z%20'%20style='fill:%230d3896;fill-rule:evenodd'%20id='path20'%20/%3e%3c/g%3e%3c/g%3e%3c/g%3e%3c/svg%3e",
  "brand-maserati": new URL('../../assets/brands/maserati.png', import.meta.url).href,
  "brand-ruf": "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3c!DOCTYPE%20svg%20PUBLIC%20'-//W3C//DTD%20SVG%201.1//EN'%20'http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd'%3e%3c!--%20Created%20with%20Inkscape%20(http://www.inkscape.org/)%20by%20Marsupilami%20--%3e%3csvg%20xmlns:svg='http://www.w3.org/2000/svg'%20xmlns='http://www.w3.org/2000/svg'%20id='svg937'%20version='1.1'%20width='1024'%20height='448'%20viewBox='-2.83763556%20-2.83763556%20229.37460112%20100.26312312'%3e%3cdefs%20id='defs934'%20/%3e%3cpath%20d='M%20146.26932,63.76814%20C%20134.11202,88.78947%20107.21866,100.03746%2084.42133,92.04813%2060.81333,83.7428%2035.19066,51.15347%2035.19066,51.15347%20l%20-10.924,27.85866%20H%200%20C%2010.368,52.86947%2020.73466,26.72814%2031.10133,0.58547%20c%207.548,0%2017.736,-0.184%2028.86667,-0.0533%205.82933,0.068%2011.908,-0.19467%2018.024,0.59866%206.564,0.85067%2011.60933,3.98534%2015.74266,8.41067%204.4,4.71067%206.776,10.93733%206.43467,19.008%20C%2098.804,39.90417%2087.18,48.2095%2071.55066,49.89083%20c%20-0.49333,0.0707%20-0.98666,0.14%20-1.48133,0.21067%203.924,4.73067%207.228,7.884%2011.89733,10.828%20-0.46,-3.784%201.06534,-9.716%202.32534,-13.39467%2014.82266,-6.24533%2021.06666,-18.236%2013.69066,-33.38%201.44667,-3.78533%203.66667,-9.88933%205.11334,-13.67466%20h%2025.18266%20c%20-6.75066,17.31066%20-13.5,34.62266%20-20.24933,51.93466%20-2.25333,4.836%20-0.37333,10.092%203.436,11.14267%203.81067,1.052%208.284,-2.312%209.83467,-7.67333%20L%20144.06802,0.27083%20h%2063.4133%20l%20-9.4627,23.33867%20h%20-33.7666%20l%20-2.1294,5.15067%20h%2033.4227%20l%20-8.8013,22.49733%20h%20-34.4534%20c%200,0%20-2.4693,5.25733%20-6.0213,12.51067%20M%2044.56133,28.5495%20c%209.692,0%2019.38267,0%2029.07333,0%201.13867,-0.20933%202.34134,-1.24%202.608,-2.14%200.31734,-0.84133%200.24134,-1.96%20-0.36,-2.90533%20H%2046.69333%20c%20-0.71067,1.68133%20-1.42133,3.364%20-2.132,5.04533'%20style='fill:%23f4f7f5;fill-opacity:1;fill-rule:nonzero;stroke:none;stroke-width:1.33333325'%20id='path494'%20/%3e%3cpath%20d='m%20216.35802,0%20c%201.2333,0%202.436,0.316%203.6133,0.94667%201.172,0.63467%202.0893,1.54%202.744,2.72%200.656,1.176%200.984,2.40533%200.984,3.68533%200,1.26534%20-0.3227,2.48267%20-0.9707,3.64934%20-0.644,1.16933%20-1.552,2.07733%20-2.7146,2.72133%20-1.1667,0.648%20-2.3827,0.97067%20-3.656,0.97067%20-1.272,0%20-2.492,-0.32267%20-3.656,-0.97067%20-1.1667,-0.644%20-2.0734,-1.552%20-2.7227,-2.72133%20-0.6507,-1.16667%20-0.9733,-2.384%20-0.9733,-3.64934%200.001,-1.28%200.3293,-2.50933%200.988,-3.68533%200.6573,-1.18133%201.5746,-2.08533%202.7506,-2.72%20C%20213.91932,0.316%20215.12462,0%20216.35802,0%20m%200,1.216%20c%20-1.0334,0%20-2.0374,0.26667%20-3.0147,0.79467%20-0.976,0.528%20-1.7413,1.28667%20-2.2933,2.26667%20-0.5507,0.984%20-0.828,2.008%20-0.828,3.07466%200.001,1.056%200.2733,2.07067%200.8146,3.04%200.5427,0.97067%201.3,1.72934%202.2734,2.27067%200.9746,0.54133%201.988,0.81467%203.048,0.81467%201.0573,0%202.0746,-0.27334%203.048,-0.81467%200.9733,-0.54133%201.728,-1.3%202.2666,-2.27067%200.5387,-0.96933%200.808,-1.984%200.808,-3.04%200,-1.06666%20-0.2733,-2.09066%20-0.8213,-3.07466%20-0.548,-0.98%20-1.3133,-1.73867%20-2.2933,-2.26667%20-0.98,-0.528%20-1.984,-0.79467%20-3.008,-0.79467%20m%20-3.224,10.19334%20V%203.50667%20h%202.716%20c%200.9293,0%201.6013,0.0693%202.0173,0.216%200.4147,0.14533%200.744,0.40133%200.9933,0.764%200.2454,0.36533%200.3694,0.75067%200.3694,1.16%200,0.57867%20-0.2067,1.08%20-0.6187,1.50933%20-0.412,0.428%20-0.96,0.668%20-1.6413,0.72134%200.2786,0.116%200.5053,0.25466%200.6706,0.41733%200.32,0.31333%200.708,0.83467%201.1694,1.56933%20l%200.9653,1.54534%20h%20-1.56%20l%20-0.7,-1.24667%20c%20-0.552,-0.976%20-0.9947,-1.59067%20-1.3333,-1.83733%20-0.232,-0.18267%20-0.5747,-0.272%20-1.024,-0.272%20l%20-0.7467,-0.001%20v%203.35733%20z%20m%201.2773,-4.44667%20h%201.548%20c%200.7387,0%201.2427,-0.11333%201.512,-0.332%200.2693,-0.22%200.4053,-0.512%200.4053,-0.87733%200,-0.23334%20-0.067,-0.44267%20-0.196,-0.628%20-0.1293,-0.184%20-0.3093,-0.32267%20-0.5386,-0.412%20-0.232,-0.0933%20-0.6574,-0.13734%20-1.2827,-0.13734%20h%20-1.448%20z'%20style='fill:%23f4f7f5;fill-opacity:1;fill-rule:nonzero;stroke:none;stroke-width:1.33333325'%20id='path498'%20/%3e%3c/svg%3e%3c!--%20version:%2020171223,%20original%20size:%20223.69933%2094.587852,%20border:%203%25%20--%3e",
  "brand-shelby": new URL('../../assets/brands/shelby.png', import.meta.url).href,
  "brand-cadillac": new URL('../../assets/brands/cadillac.png', import.meta.url).href,
  "brand-ginetta": "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='utf-8'?%3e%3c!--%20Generator:%20Adobe%20Illustrator%2027.0.0,%20SVG%20Export%20Plug-In%20.%20SVG%20Version:%206.00%20Build%200)%20--%3e%3csvg%20version='1.1'%20id='Layer_1'%20xmlns='http://www.w3.org/2000/svg'%20xmlns:xlink='http://www.w3.org/1999/xlink'%20x='0px'%20y='0px'%20viewBox='0%200%202500%20313'%20style='enable-background:new%200%200%202500%20313;'%20xml:space='preserve'%3e%3cstyle%20type='text/css'%3e%20.st0{fill:%23EE7F13;}%20%3c/style%3e%3cpath%20class='st0'%20d='M2119.1,0.1l-293.2,1.3l-32.7,53.7h123L1761.7,313h69.4l155.8-256.5l98.2-1.3L2119.1,0.1z%20M1433.2,55.1h123%20L1401.7,313h69.4L1627,56.4l98.2-1.3l34-55L1466,1.4L1433.2,55.1z%20M2192.4,106.1l30.1-49.7h176.7l-32.7,49.7H2192.4z%20M2188.5,0.1%20L2000,312.9h70.7l92.9-157.1h176.7L2250,312.9h68.1L2500,1.4L2188.5,0.1z%20M596.9,2.7L379.6,312.9h72l216-311.5L596.9,2.7z%20M1199,55.1h166.2l32.7-53.7h-233L963.4,312.9h251.3l35.3-57.6h-176.7l56.3-87.7l129.6-1.3l39.3-61.5h-132.2L1199,55.1z%20M862.6,312.9L1066.8,1.4h-68.1L852.1,223.9L812.8,1.4h-64.1L531.4,312.9h69.4L756.5,90.4l40.6,222.5H862.6z%20M505.2,1.4H0%20l189.8,311.5h103.4L431.9,110h-212l32.7,53.7h66.8l-74.6,103.4L111.3,56.4h281.4l-7.9,11.8h73.3L505.2,1.4z'/%3e%3c/svg%3e",
  "brand-ktm": "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3c!--%20Created%20with%20Inkscape%20(http://www.inkscape.org/)%20--%3e%3csvg%20xmlns:svg='http://www.w3.org/2000/svg'%20xmlns='http://www.w3.org/2000/svg'%20version='1.0'%20width='779.52753'%20height='305.65234'%20id='svg4313'%3e%3cdefs%20id='defs4315'%20/%3e%3cg%20transform='translate(-983.655,-90.09547)'%20id='layer1'%3e%3cg%20id='g11108'%3e%3cpath%20d='M%20983.65498,395.74782%20L%201763.1825,395.74782%20L%201763.1825,90.095474%20L%20983.65498,90.095474%20L%20983.65498,395.74782%20z%20'%20style='fill:%23f27620;fill-rule:nonzero;stroke:none;stroke-width:0.85000002;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none'%20id='path10969'%20/%3e%3cpath%20d='M%201019.0881,353.21393%20L%201118.1189,353.21393%20L%201143.0128,292.36895%20L%201188.8032,353.21393%20L%201402.129,353.21393%20L%201468.0891,291.76025%20L%201457.0959,353.21393%20L%201540.6812,353.21393%20L%201609.6398,292.39624%20L%201600.1905,353.21393%20L%201690.3177,353.21393%20L%201727.7495,183.55307%20L%201637.1683,183.55307%20L%201563.7584,248.24112%20L%201577.9312,183.55307%20L%201491.0753,183.55307%20L%201396.314,278.51373%20L%201435.9265,162.26597%20L%201580.8386,162.26597%20L%201587.4714,132.62936%20L%201207.5192,132.62936%20L%201196.3448,162.26597%20L%201336.0779,162.26597%20L%201277.2046,311.49371%20L%201230.7782,250.49434%20L%201311.0021,183.55307%20L%201243.8611,183.55307%20L%201161.5475,249.37683%20L%201189.258,183.55307%20L%201091.1353,183.55307%20L%201019.0881,353.21393'%20style='fill:%23221f1f;fill-rule:nonzero;stroke:none;stroke-width:0.85000002;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none'%20id='path10993'%20/%3e%3c/g%3e%3c/g%3e%3c/svg%3e",
  "brand-praga": new URL('../../assets/brands/praga.png', import.meta.url).href,
  "brand-glickenhaus": new URL('../../assets/brands/glickenhaus.png', import.meta.url).href,
  "brand-kart": new URL('../../assets/brands/karting.svg', import.meta.url).href,
  "brand-formula": new URL('../../assets/brands/formula.svg', import.meta.url).href,
  "brand-prototype": new URL('../../assets/brands/prototypes.svg', import.meta.url).href
};
/** Two columns of the old ~180px tiles, and two rows of the old ~132px tiles. */
export var BRAND_HERO_GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 220px), 1fr))",
  gap: 14
};
export function BrandHero({
  id,
  brand,
  title,
  line,
  colour,
  locked,
  selected,
  delay = 0,
  testid,
  onClick,
  tall
}: {
  id: string
  brand: string
  title: string
  line: string
  colour: string
  locked: boolean
  selected: boolean
  delay?: number
  testid: string
  onClick: () => void
  tall: boolean
}) {
  const calm = useCalm();
  const logo = (BRAND_LOGOS as Record<string, string>)[id];
  const height = tall ? 300 : 264;
  return /* @__PURE__ */<motion.button type="button" data-testid={testid} data-brand={id} data-locked={locked ? "1" : "0"} aria-pressed={selected} onClick={onClick} initial={calm ? false : {
    opacity: 0,
    y: 18,
    scale: .96
  }} animate={{
    opacity: 1,
    y: 0,
    scale: 1
  }} transition={{
    delay,
    duration: .35
  }} whileHover={calm ? void 0 : {
    y: -6,
    scale: 1.015
  }} whileTap={{
    scale: .985
  }} style={{
    position: "relative",
    display: "block",
    width: "100%",
    height,
    padding: 0,
    overflow: "hidden",
    cursor: "pointer",
    textAlign: "left",
    color: "#fff",
    borderRadius: 22,
    border: `1px solid ${selected ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.12)"}`,
    background: "linear-gradient(165deg, #12141a 0%, #08090d 52%, #030407 100%)",
    backdropFilter: "blur(22px) saturate(120%)",
    WebkitBackdropFilter: "blur(22px) saturate(120%)",
    boxShadow: selected ? `inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -18px 28px rgba(0,0,0,0.45), 0 0 0 1px ${colour}88, 0 16px 34px rgba(0,0,0,0.5)` : "inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -18px 28px rgba(0,0,0,0.42), 0 14px 30px rgba(0,0,0,0.46)"
  }}>{tournamentHero(id) && /* @__PURE__ */<img src={tournamentHero(id)} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />} /* @__PURE__ */<div aria-hidden style={{
      position: "absolute",
      inset: 0,
      background: tournamentHero(id) ? "linear-gradient(180deg, rgba(5,6,10,0.15), rgba(5,6,10,0.72))" : `radial-gradient(90% 70% at 50% 0%, ${colour}33 0%, transparent 58%)`,
      pointerEvents: "none"
    }} /> /* @__PURE__ */<motion.div aria-hidden animate={calm ? void 0 : {
      opacity: [.18, .34, .18]
    }} transition={{
      duration: 5.2,
      repeat: 1e400,
      ease: "easeInOut"
    }} style={{
      position: "absolute",
      left: "18%",
      right: "18%",
      top: -30,
      height: 90,
      borderRadius: "50%",
      background: "rgba(255,255,255,0.16)",
      filter: "blur(18px)",
      pointerEvents: "none"
    }} />{!calm && /* @__PURE__ */<motion.div aria-hidden animate={{
      x: ["-140%", "160%"]
    }} transition={{
      duration: 4.2,
      repeat: 1e400,
      ease: "easeInOut",
      repeatDelay: 2.6 + delay
    }} style={{
      position: "absolute",
      top: -40,
      bottom: -40,
      width: "34%",
      background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent)",
      transform: "skewX(-18deg)",
      pointerEvents: "none"
    }} />} /* @__PURE__ */<div style={{
      position: "absolute",
      inset: 0,
      background: "linear-gradient(180deg, rgba(255,255,255,0.07), transparent 28%, rgba(0,0,0,0.38))",
      pointerEvents: "none"
    }} /> /* @__PURE__ */<div style={{
      position: "relative",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "16px 16px 68px"
    }}>{logo ? /* @__PURE__ */<motion.img src={logo} alt={brand} animate={calm ? void 0 : {
        y: [0, -6, 0]
      }} transition={{
        duration: 3.6,
        repeat: 1e400,
        ease: "easeInOut",
        delay
      }} style={{
        maxHeight: tall ? 156 : 132,
        maxWidth: "78%",
        objectFit: "contain",
        filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.55))",
        background: "transparent"
      }} /> : /* @__PURE__ */<b style={{
        fontSize: 28
      }}>{brand}</b>}</div> /* @__PURE__ */<div style={{
      position: "absolute",
      left: 16,
      right: 16,
      bottom: 14
    }}> /* @__PURE__ */<div className="eyebrow" style={{
        color: "#fff",
        opacity: .9
      }}>{brand}</div> /* @__PURE__ */<div style={{
        fontSize: 20,
        fontWeight: 900,
        letterSpacing: "-0.03em",
        lineHeight: 1
      }}>{title}</div> /* @__PURE__ */<div className="row" style={{
        gap: 6,
        marginTop: 6,
        fontSize: 12,
        opacity: .92
      }}>{locked && /* @__PURE__ */<Lock size={12} />} /* @__PURE__ */<span>{line}</span></div></div></motion.button>;
}
