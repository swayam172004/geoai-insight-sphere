
# GeoAI Earth Intelligence Platform

### AI-Powered Geospatial Analysis, Earth Observation and Land-Cover Intelligence

GeoAI Earth Intelligence Platform is a web-based geospatial intelligence system that combines satellite remote sensing, Google Earth Engine, machine learning, deep learning and environmental analysis to transform geographic coordinates and selected study areas into meaningful environmental information.

The platform integrates interactive mapping, satellite-derived indicators, terrain analysis, AI-based land-cover classification, authenticated analysis history and geospatial data services through a modern web application and a modular Python backend.

<p align="center">
  <strong>Explore. Analyze. Classify. Understand the Earth.</strong>
</p>

---

## 1. Project Overview

Traditional geospatial analysis often requires specialized GIS software, remote-sensing knowledge, satellite imagery processing workflows and technical experience.

GeoAI Earth Intelligence aims to make these capabilities accessible through a unified web interface.

Users can explore geographic locations, select coordinates or study areas, retrieve satellite-derived information and run AI-powered land-cover classification without manually downloading or uploading satellite imagery.

The platform connects a modern frontend to a FastAPI backend, which communicates with Google Earth Engine, machine-learning inference services and MongoDB.

### Project Objectives

- Make satellite-based environmental analysis accessible through a web application.
- Integrate Earth observation data with AI-based land-cover classification.
- Provide geographic analysis using coordinates and selected geometries.
- Calculate vegetation, water and built-up indicators from satellite imagery.
- Combine land-cover information with elevation, slope and climate-related data.
- Provide interactive geographic visualization and study-area exploration.
- Maintain authenticated user analysis history.
- Provide aggregate platform statistics and administrative data access.
- Establish a reproducible machine-learning dataset and model-training pipeline.

### Live Platform

| Component | Deployment |
|---|---|
| Web application | https://geoai-insight-sphere.vercel.app/ |
| Backend API | https://geoai-insight-sphere.onrender.com |
| API documentation | https://geoai-insight-sphere.onrender.com/docs |
| Backend health | https://geoai-insight-sphere.onrender.com/health |
| Source repository | https://github.com/swayam172004/geoai-insight-sphere |

The backend may take additional time to respond after an idle period, depending on the hosting plan and service availability.

---

## 2. Platform Capabilities

The application is organized into interconnected modules.

### 2.1 Interactive Geospatial Map

The Interactive Map provides a geographic workspace for exploring locations and performing spatial analysis.

Implemented capabilities include:

- Interactive Leaflet-based map visualization.
- OpenStreetMap, satellite, terrain and other configured base-map options.
- Coordinate selection through map interaction.
- Geographic markers and location inspection.
- Drawing and selecting geographic geometries.
- Polygon-based study-area selection.
- Geometry export using GeoJSON.
- Distance and area measurement tools.
- Backend-connected geospatial analysis.
- Earth Engine-backed thematic map-layer services.

The map supports the connection between geographic selection and backend analysis workflows.

### 2.2 Composite Environmental Analysis

The composite analysis service accepts latitude and longitude coordinates and retrieves multiple environmental measurements.

The analysis pipeline combines:

| Parameter | Purpose |
|---|---|
| Land cover | Identifies the dominant land-cover category |
| NDVI | Measures vegetation greenness and condition |
| NDWI | Supports water-related surface analysis |
| NDBI | Supports built-up and urban surface analysis |
| Elevation | Provides terrain elevation information |
| Slope | Measures terrain steepness |
| Temperature | Provides climate-related temperature information |
| Humidity | Provides atmospheric humidity information |
| Rainfall | Provides rainfall-related information |

The backend executes independent geospatial data retrieval operations concurrently and combines their outputs into a structured response.

A deterministic, rule-based natural-language summary is generated from the returned measurements.

### 2.3 AI Land-Cover Classification

The AI classification service uses a ResNet-18 convolutional neural network exported to ONNX for backend inference.

The system retrieves satellite imagery for the requested location through Google Earth Engine, prepares the required image patch and sends it to the trained model.

The classification output includes the predicted land-cover category and associated model information.

The model supports eight land-cover classes:

1. Tree
2. Shrub and grass
3. Cropland
4. Built-up
5. Bare land
6. Snow and ice
7. Water
8. Wetland

### 2.4 Study-Area Classification

The backend supports classification beyond a single geographic point.

Two study-area analysis workflows are implemented:

- **Square study-area classification:** accepts a center coordinate and an area selection of 1, 2 or 5 km.
- **Selected geometry classification:** accepts a geographic geometry for polygon-based analysis.

These workflows retrieve the relevant imagery and use the classification pipeline to produce study-area results.

### 2.5 Authentication and User Management

The platform includes an authentication system based on:

- User registration.
- User login.
- Password hashing.
- JWT access tokens.
- Token expiry validation.
- Authenticated user identification.
- Account activity checks.

Passwords are stored as hashes rather than plaintext.

JWT validation checks the configured signing algorithm, issuer, audience and token expiry.

### 2.6 Personal Analysis History

Authenticated users can retrieve their own completed analysis records.

Analysis records can be associated with the authenticated user's database identifier.

The personal history service filters records by user ID, preventing the personal history endpoint from returning another user's records.

### 2.7 Administrative History and Database Access

The backend provides administrator-protected database operations.

Administrative endpoints use the `ADMIN_API_KEY` environment variable and the `X-Admin-Key` request header.

These operations include:

- Database connectivity verification.
- Test record insertion.
- Recent record retrieval.
- Analysis history retrieval.
- Administrative statistics retrieval.

The administrative history endpoint is separate from the authenticated personal history endpoint.

### 2.8 Platform Statistics

The statistics service calculates aggregate information from completed analysis records in MongoDB.

Available statistics include:

- Total completed analyses.
- Number of analysis types.
- Coordinate-based analysis count.
- Unique coordinate locations.
- Latest analysis timestamp.
- Analysis-type distribution.
- Monthly analysis activity.

A separate public statistics endpoint exposes aggregate information without returning individual database records.

---

## 3. System Architecture

The platform follows a modular frontend-backend architecture.

```text
                       USER
                        |
                        v
              GEOAI WEB APPLICATION
                 Vercel Deployment
                        |
             React + TanStack Start
                        |
             Interactive Map / UI
                        |
             Frontend API Integration
                        |
                        v
                 FASTAPI BACKEND
                 Render Deployment
                        |
        +---------------+----------------+
        |               |                |
        v               v                v
 Google Earth       ONNX Runtime       MongoDB
 Engine Services    Classification     Database
        |               |                |
        |               |                |
        v               v                v
 Sentinel-2         ResNet-18          Users
 WorldCover         Model              Analysis Records
 NASADEM            Inference          Statistics
 ERA5-Land
        |
        v
 Geospatial and Environmental Results
        |
        v
 Structured API Responses
        |
        v
 GEOAI WEB APPLICATION
```

### Architecture Components

| Component | Responsibility |
|---|---|
| React frontend | User interface and application interaction |
| TanStack Start | Application routing and frontend framework |
| Leaflet | Interactive geographic visualization |
| FastAPI | Backend API and request handling |
| Google Earth Engine | Satellite imagery and geospatial computation |
| ONNX Runtime | Deep-learning model inference |
| ResNet-18 | Land-cover classification |
| MongoDB | Authentication and analysis data storage |
| Vercel | Frontend deployment |
| Render | Backend deployment |

### Data Flow

A typical coordinate-analysis workflow follows these steps:

1. The user selects a geographic location.
2. The frontend obtains the latitude and longitude.
3. The frontend sends a request to the FastAPI backend.
4. The backend validates the request.
5. Google Earth Engine retrieves the required geospatial information.
6. The classification service prepares imagery when AI inference is requested.
7. ONNX Runtime executes the trained model.
8. The backend combines the relevant results.
9. Successful analysis results can be recorded in MongoDB.
10. The API returns structured results to the frontend.
11. The frontend displays the analysis and geographic information.

---

## 4. Geospatial Data and Remote Sensing

Google Earth Engine is the primary geospatial processing service.

The platform uses satellite and environmental datasets to retrieve information about geographic locations.

### 4.1 Sentinel-2

Sentinel-2 imagery is used for land-cover classification and satellite-derived environmental indicators.

The classification training pipeline uses:

`COPERNICUS/S2_SR_HARMONIZED`

The existing model-training workflow uses a cloud-filtered annual composite.

### 4.2 ESA WorldCover

Dataset:

`ESA/WorldCover/v200/2021`

ESA WorldCover provides land-cover reference labels for the machine-learning dataset.

The original WorldCover categories are mapped into eight broader classes for model training.

### 4.3 NASADEM

NASADEM elevation data is used for terrain elevation analysis.

### 4.4 ERA5-Land

ERA5-Land is used as a climate-related data source within the environmental analysis workflow.

### 4.5 Satellite-Derived Indicators

**Normalized Difference Vegetation Index (NDVI)**

NDVI supports vegetation monitoring and is calculated from near-infrared and red reflectance.

\[
NDVI = \frac{NIR - Red}{NIR + Red}
\]

**Normalized Difference Water Index (NDWI)**

NDWI supports water-related surface analysis.

\[
NDWI = \frac{Green - NIR}{Green + NIR}
\]

**Normalized Difference Built-up Index (NDBI)**

NDBI supports the identification and analysis of built-up surfaces.

\[
NDBI = \frac{SWIR - NIR}{SWIR + NIR}
\]

The interpretation of these indicators depends on the imagery, spectral bands, processing method and geographic context.

---

## 5. AI and Machine Learning Methodology

The land-cover classification system is based on a ResNet-18 convolutional neural network.

The model is trained using satellite image patches and land-cover labels derived from ESA WorldCover.

### 5.1 Classification Task

The objective is to classify a satellite image patch into one of eight land-cover categories.

| Property | Configuration |
|---|---|
| Model architecture | ResNet-18 |
| Input patch | 65 × 65 pixels |
| Approximate ground coverage | 650 m at 10 m sampling |
| Classification classes | 8 |
| Training imagery | Sentinel-2 |
| Reference labels | ESA WorldCover 2021 |
| Training framework | PyTorch |
| Deployment format | ONNX |
| Inference runtime | ONNX Runtime |

The patch represents a local spatial context rather than a pixel-by-pixel land-cover segmentation map.

### 5.2 Dataset Generation

The dataset-generation pipeline is located in the `ml/` directory.

The workflow includes:

1. Loading ESA WorldCover reference labels.
2. Mapping the original land-cover codes into eight classes.
3. Sampling geographic points using stratified sampling.
4. Dividing sampling across eight geographic regions.
5. Retrieving cloud-filtered Sentinel-2 imagery.
6. Extracting 65 × 65 image patches.
7. Exporting samples as TFRecord files.

The current six-band export script is configured for approximately 16,000 patches:

- 250 points per class per region.
- Eight classes.
- Eight geographic regions.
- Five chunks per region.

### 5.3 Geographic Regions

The training workflow defines the following regions:

- North America
- South America
- Europe
- Africa
- Middle East
- South Asia
- East Asia
- Oceania

### 5.4 Model Training

The training script uses ResNet-18 with an adapted input layer to support the selected number of satellite bands.

Training configuration includes:

| Parameter | Configuration |
|---|---|
| Architecture | ResNet-18 |
| Epochs | 20 |
| Batch size | 64 |
| Optimizer | AdamW |
| Learning rate | 0.001 |
| Learning-rate scheduler | Cosine Annealing |
| Validation fraction | 10% |
| Random seed | 42 |
| Augmentation | Horizontal flips, vertical flips and 90-degree rotations |

The training script uses a geographically separated test strategy.

Oceania and the Middle East are held out from training and validation and are used for final evaluation.

This approach provides a more meaningful assessment of geographic generalization than randomly splitting nearby image patches.

### 5.5 Reported Model Evaluation

The existing four-band model experiment reports the following results on 3,999 test patches from held-out regions.

**Overall test accuracy: 74.9%**

| Land-cover class | Recall | Precision |
|---|---:|---:|
| Tree | 0.58 | 0.85 |
| Shrub / grass | 0.64 | 0.46 |
| Cropland | 0.64 | 0.68 |
| Built-up | 0.94 | 0.82 |
| Bare | 0.78 | 0.61 |
| Snow / ice | 0.91 | 0.98 |
| Water | 0.99 | 0.99 |
| Wetland | 0.50 | 0.83 |

These values describe the reported model experiment and should not be interpreted as a guarantee of accuracy for every geographic location.

### 5.6 Model Observations

The reported evaluation indicates:

- Stronger classification performance for water and snow/ice.
- Strong built-up classification performance.
- More difficult separation between tree, shrub/grass, cropland and wetland.
- Confusion between visually similar land-cover categories.

Increasing the training dataset from approximately 1,600 to 16,000 patches improved reported accuracy from approximately 73% to 75%.

This suggests that improving spectral information, seasonal representation and reference-label quality may be important next steps.

### 5.7 Four-Band Deployment and Six-Band Research Pipeline

An important distinction exists between the deployed model and the current model-training scripts.

**Existing deployed model configuration**

- B4 — Red
- B3 — Green
- B2 — Blue
- B8 — Near Infrared

**Current retraining configuration**

- B4 — Red
- B3 — Green
- B2 — Blue
- B8 — Near Infrared
- B11 — Shortwave Infrared 1
- B12 — Shortwave Infrared 2

The six-band pipeline is intended for further model development and experimentation.

A six-band model must not replace the deployed four-band model until the corresponding ONNX model, metadata, inference preprocessing and compatibility have all been verified together.

### 5.8 ONNX Deployment

The trained PyTorch model is exported to ONNX for backend inference.

The export process produces:

- `landcover.onnx`
- `landcover_meta.json`

The metadata file stores:

- Class names.
- Satellite band order.
- Input patch dimensions.
- Normalization means.
- Normalization standard deviations.
- Satellite composite configuration.

Keeping model metadata alongside the ONNX file ensures that inference preprocessing can follow the training configuration.

---

## 6. Backend API Reference

The backend is implemented using FastAPI.

Interactive API documentation is available at:

https://geoai-insight-sphere.onrender.com/docs

### 6.1 Core Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Backend service information |
| GET | `/health` | Backend and Earth Engine status |
| POST | `/api/analyze` | Composite environmental analysis |
| POST | `/api/classify` | Coordinate-based AI classification |
| POST | `/api/classify-area` | Square study-area classification |
| POST | `/api/classify-geometry` | Selected-geometry classification |
| GET | `/api/map-layers/{layer_name}` | Earth Engine map-layer service |
| GET | `/api/earth-engine/test` | Earth Engine connectivity test |

### 6.2 Environmental Analysis

`POST /api/analyze`

Example request:

```json
{
  "latitude": 22.7196,
  "longitude": 75.8577
}
```

The endpoint retrieves land-cover, vegetation, terrain and climate-related information and returns a composite response.

### 6.3 AI Classification

`POST /api/classify`

Example request:

```json
{
  "latitude": 22.7196,
  "longitude": 75.8577
}
```

The endpoint retrieves the required imagery and executes the land-cover classification model.

### 6.4 Square Study-Area Classification

`POST /api/classify-area`

Example request:

```json
{
  "latitude": 22.7196,
  "longitude": 75.8577,
  "area_km": 1
}
```

Supported area values are 1, 2 and 5 km.

### 6.5 Selected Geometry Classification

`POST /api/classify-geometry`

Example request:

```json
{
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [75.85, 22.71],
        [75.86, 22.71],
        [75.86, 22.72],
        [75.85, 22.72],
        [75.85, 22.71]
      ]
    ]
  }
}
```

The geometry is submitted to the backend for selected-area classification.

### 6.6 Authentication Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Retrieve the authenticated user |

Authenticated requests use a Bearer access token.

### 6.7 History and Statistics Endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/my/history` | Authenticated user |
| GET | `/api/history` | Administrator |
| GET | `/api/statistics` | Administrator |
| GET | `/api/public/statistics` | Public aggregate statistics |

History endpoints support pagination and optional analysis-type filtering.

### 6.8 Database Administration Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/database/test` | Test MongoDB connectivity |
| POST | `/api/database/test-insert` | Insert a test record |
| GET | `/api/database/test-read` | Retrieve recent records |

Database administration endpoints require the configured administrator key.

---

## 7. Database Design and Data Management

MongoDB is used as the platform's database.

The primary database is named:

`geoai`

The main collections include:

| Collection | Purpose |
|---|---|
| `users` | User accounts and authentication information |
| `analysis_records` | Completed analysis records and related metadata |

### 7.1 User Records

User records include:

- Email address.
- Password hash.
- Account creation timestamp.
- Account activity status.
- User role.

Email addresses are normalized before registration, and a unique index is created to prevent duplicate accounts.

### 7.2 Analysis Records

Analysis records can include:

- Analysis type.
- Source endpoint.
- Input coordinates or geometry.
- Analysis result.
- Completion status.
- Creation timestamp.
- Associated user ID, when available.

### 7.3 Data Separation

The platform provides separate access paths for:

- Public aggregate statistics.
- Authenticated personal history.
- Administrator-only analysis history.
- Administrator-only database operations.

Public statistics expose aggregate information rather than individual analysis records.

---

## 8. Frontend Application

The frontend is built with React and TanStack Start.

### Core Technologies

| Technology | Role |
|---|---|
| React 19 | Component-based user interface |
| TypeScript | Static type checking |
| TanStack Start | Application framework |
| TanStack Router | File-based routing |
| Vite | Development and production build |
| Tailwind CSS | Styling |
| Leaflet | Geographic maps |
| React Leaflet | React integration for Leaflet |
| Recharts | Data visualization |
| React Query | Asynchronous data management |
| Lucide React | Interface icons |

### Application Routes

The frontend includes the following application areas:

| Route | Purpose |
|---|---|
| `/` | Main application dashboard |
| `/about` | Project information |
| `/auth` | Authentication |
| `/map` | Interactive geospatial map |
| `/predict` | AI-based study-area prediction |
| `/history` | Analysis history |
| `/my-history` | Personal analysis history |
| `/statistics` | Platform statistics |

The frontend communicates with the backend using the configured API base URL.

---

## 9. Repository Structure

The project is organized into frontend, backend and machine-learning components.

```text
geoai-insight-sphere/
│
├── .github/
│   └── workflows/
│       ├── frontend-ci.yml
│       └── sync-bun-lock.yml
│
├── public/
│   └── GeoAI Earth Intelligence Branding (1).png
│
├── src/
│   ├── components/
│   │   └── layout/
│   │       └── app-shell.tsx
│   │
│   ├── lib/
│   │
│   ├── routes/
│   │   ├── __root.tsx
│   │   ├── index.tsx
│   │   ├── about.tsx
│   │   ├── auth.tsx
│   │   ├── map.tsx
│   │   ├── predict.tsx
│   │   ├── history.tsx
│   │   ├── my-history.tsx
│   │   └── statistics.tsx
│   │
│   ├── routeTree.gen.ts
│   └── router.tsx
│
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── requirements.txt
│   │
│   ├── routers/
│   │   ├── analysis.py
│   │   ├── area_analysis.py
│   │   ├── auth.py
│   │   ├── classify.py
│   │   ├── land_surface.py
│   │   ├── landcover.py
│   │   ├── map_layers.py
│   │   ├── public_statistics.py
│   │   ├── terrain.py
│   │   ├── vegetation.py
│   │   └── weather.py
│   │
│   ├── services/
│   │   ├── analysis_history.py
│   │   ├── area_classifier.py
│   │   ├── area_imagery.py
│   │   ├── auth.py
│   │   ├── classifier.py
│   │   ├── earth_engine.py
│   │   ├── landcover.py
│   │   ├── map_layers.py
│   │   ├── mongodb.py
│   │   ├── terrain.py
│   │   ├── vegetation.py
│   │   └── weather.py
│   │
│   ├── models/
│   │
│   └── ml/
│       ├── landcover.onnx
│       └── landcover_meta.json
│
├── ml/
│   ├── 02_export_patches.py
│   ├── 03_prepare_dataset.py
│   ├── 04_train.py
│   ├── 05_export_onnx.py
│   └── requirements.txt
│
├── package.json
├── bun.lock
├── bunfig.toml
├── vite.config.ts
├── tsconfig.json
├── eslint.config.js
├── .env.example
├── AGENTS.md
└── README.md
```

This is a representative structure of the primary application components. Supporting files and additional assets may also be present.

---

## 10. Local Development Setup

### 10.1 Prerequisites

Install the following tools:

- Python 3.10 or a compatible version supported by the backend dependencies.
- Node.js and Bun.
- Git.
- A Google Cloud project registered for Earth Engine.
- A Google Earth Engine service account.
- A MongoDB Atlas database or compatible MongoDB deployment.

### 10.2 Clone the Repository

```bash
git clone https://github.com/swayam172004/geoai-insight-sphere.git

cd geoai-insight-sphere
```

### 10.3 Backend Setup

Move into the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it.

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

Linux or macOS:

```bash
source .venv/bin/activate
```

Install backend dependencies:

```bash
pip install -r requirements.txt
```

Configure the required environment variables before starting the backend.

Start the development server:

```bash
uvicorn main:app --reload
```

The backend should be available at:

`http://localhost:8000`

Interactive API documentation:

`http://localhost:8000/docs`

### 10.4 Frontend Setup

Open a separate terminal in the repository root.

Install dependencies:

```bash
bun install
```

Configure the frontend API URL in the root `.env` file:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Start the development server:

```bash
bun run dev
```

The frontend development server will display its local URL in the terminal.

---

## 11. Environment Configuration

The platform uses environment variables to separate application configuration from source code.

### 11.1 Frontend

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend API base URL |

Example:

```env
VITE_API_BASE_URL=https://geoai-insight-sphere.onrender.com
```

### 11.2 Backend

| Variable | Purpose |
|---|---|
| `GEE_PROJECT_ID` | Google Earth Engine project ID |
| `GEE_SERVICE_ACCOUNT_JSON` | Service-account JSON supplied as an environment variable |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to a service-account key file |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET_KEY` | JWT signing secret |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT access-token lifetime |
| `ADMIN_API_KEY` | Administrator API key |
| `CORS_ORIGINS` | Allowed frontend origins |
| `HOST` | Backend host binding |
| `PORT` | Backend port |

### 11.3 Example Backend Configuration

```env
GEE_PROJECT_ID=your-earth-engine-project-id

GEE_SERVICE_ACCOUNT_JSON=

GOOGLE_APPLICATION_CREDENTIALS=./service-account.json

MONGODB_URI=

JWT_SECRET_KEY=replace-with-a-strong-secret-of-at-least-32-bytes

ACCESS_TOKEN_EXPIRE_MINUTES=60

ADMIN_API_KEY=replace-with-a-strong-admin-key

CORS_ORIGINS=https://geoai-insight-sphere.vercel.app,http://localhost:5173

HOST=0.0.0.0

PORT=8000
```

The actual deployment must use unique, strong secrets.

**Never commit real credentials, private keys, database connection strings or administrator keys to GitHub.**

The JWT secret must contain at least 32 bytes. The configured token lifetime must be between 5 and 1,440 minutes.

---

## 12. Deployment Architecture

The current application uses separate frontend and backend deployments.

### 12.1 Frontend Deployment — Vercel

The frontend is deployed using Vercel.

Configuration:

- Repository: `swayam172004/geoai-insight-sphere`
- Root directory: repository root.
- Build system: Vite with TanStack Start and Nitro.
- Environment variable: `VITE_API_BASE_URL`.

The frontend API URL should point to the deployed backend.

### 12.2 Backend Deployment — Render

The backend is deployed as a Python web service.

Configuration:

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health endpoint | `/health` |

Configure the required backend environment variables in the Render dashboard.

### 12.3 Google Earth Engine Configuration

The backend requires valid Earth Engine credentials.

The application supports:

- A service-account JSON file.
- Service-account JSON supplied through `GEE_SERVICE_ACCOUNT_JSON`.

The service account must have access to the configured Earth Engine project and the necessary Google Cloud permissions.

### 12.4 MongoDB Configuration

Configure `MONGODB_URI` in the backend deployment environment.

Ensure that:

- The MongoDB deployment is available.
- The database user has the required permissions.
- Network access rules permit the backend connection.
- Credentials are kept private.

### 12.5 CORS Configuration

The backend uses `CORS_ORIGINS` to define permitted frontend origins.

Production configuration should explicitly list the deployed frontend domain rather than relying on a wildcard origin.

---

## 13. Continuous Integration and Quality Assurance

The repository includes a GitHub Actions frontend CI workflow.

Workflow:

`.github/workflows/frontend-ci.yml`

The workflow runs on pushes and pull requests targeting `main`, and can also be started manually.

### Frontend CI Pipeline

```text
        Repository Update
                |
                v
         Checkout Source
                |
                v
          Setup Bun
                |
                v
       Install Dependencies
                |
                v
           ESLint
                |
                v
       Production Build
                |
                v
       TypeScript Check
                |
                v
        Workflow Result
```

The pipeline verifies:

1. Dependency installation using the frozen lockfile.
2. ESLint checks.
3. Production frontend build.
4. TypeScript compilation checks.

A successful workflow indicates that the frontend passed these automated checks for that commit.

It does not independently prove that every external service or live application workflow is functioning correctly.

---

## 14. Model Reproduction and Research Workflow

The machine-learning pipeline is maintained separately from the deployed application.

The scripts in `ml/` support dataset creation, training and ONNX export.

### Step 1 — Install ML Dependencies

```bash
pip install -r ml/requirements.txt
```

### Step 2 — Export Satellite Patches

```bash
python ml/02_export_patches.py
```

This starts Earth Engine export tasks.

The exported TFRecord files are stored in the configured Google Drive folder after the tasks complete.

### Step 3 — Prepare the Dataset

Download the exported TFRecord files into a folder named `patches` next to the preparation script.

Run:

```bash
python ml/03_prepare_dataset.py
```

This creates:

`dataset.npz`

The script also reports class and regional distributions.

### Step 4 — Train the Model

```bash
python ml/04_train.py
```

The training process:

- Loads the prepared dataset.
- Separates geographically held-out test regions.
- Calculates training-set normalization statistics.
- Trains the ResNet-18 model.
- Selects the best epoch using validation accuracy.
- Evaluates the model on unseen geographic regions.
- Reports per-class metrics and a confusion matrix.

The output checkpoint is:

`landcover_resnet18.pt`

### Step 5 — Export to ONNX

```bash
python ml/05_export_onnx.py
```

This generates:

- `landcover.onnx`
- `landcover_meta.json`

The export script also compares ONNX and PyTorch outputs as a consistency check.

### Step 6 — Deployment Compatibility

Before replacing the model in `backend/ml/`:

1. Confirm the model input band count.
2. Confirm the band order.
3. Confirm the patch dimensions.
4. Confirm normalization metadata.
5. Confirm the satellite composite configuration.
6. Verify inference using the backend classifier.
7. Run geographic test cases.
8. Verify the deployed prediction workflow.

The ONNX model and its metadata must always be treated as a matching pair.

---

## 15. Scientific and Technical Limitations

The platform combines multiple data sources and computational methods. Results should be interpreted with awareness of their limitations.

### 15.1 Reference Label Limitations

The classification model uses ESA WorldCover as its reference-label source.

WorldCover is itself a remotely sensed land-cover product. Therefore, the trained model learns patterns represented by those reference labels and may inherit their classification errors.

### 15.2 Spatial Generalization

The geographically held-out test strategy helps evaluate performance outside the training regions.

However, a limited set of held-out regions cannot establish equal accuracy across every country, biome, season or landscape.

### 15.3 Temporal Limitations

The reported deployed model experiment uses a 2021 Sentinel-2 composite.

Its reported evaluation should not be interpreted as validation of current-year land-cover conditions.

Changes in land use, vegetation, weather, seasonal conditions and satellite acquisition can affect predictions.

### 15.4 Patch-Level Classification

The classifier predicts a land-cover category for a satellite image patch.

It is not a semantic segmentation model and does not produce a validated class label for every individual pixel.

### 15.5 Class Confusion

The reported model experiment shows differences in precision and recall across classes.

In particular, shrub/grass and wetland classification remain challenging.

### 15.6 Data Availability

Earth Engine services, satellite imagery, climate datasets and external providers may occasionally be unavailable or incomplete.

The backend may return errors when data cannot be retrieved.

Climate values should be interpreted carefully when a provider is unavailable; the composite analysis implementation can return fallback values.

### 15.7 Operational Dependencies

The deployed platform depends on:

- Vercel availability.
- Render availability.
- Google Earth Engine authentication.
- MongoDB connectivity.
- Correct environment configuration.
- Valid ONNX model files and metadata.

The platform is not independent of these external services.

---

## 16. Security Considerations

Security is an important part of the platform architecture.

Current implementation safeguards include:

- Password hashing.
- JWT-based authentication.
- JWT issuer and audience validation.
- Token expiry validation.
- Authenticated personal history access.
- Administrator key protection for private database endpoints.
- Constant-time administrator-key comparison.
- Explicit CORS configuration.
- Environment-based secret management.
- Public statistics limited to aggregate information.

### Production Security Recommendations

Before wider public deployment, continue reviewing:

- Authentication rate limiting.
- Registration abuse prevention.
- Secret rotation procedures.
- Database backups and recovery.
- Dependency vulnerability monitoring.
- Request-size and geometry-complexity limits.
- API abuse and resource-consumption controls.
- Logging and monitoring of failed authentication attempts.

The presence of authentication and administrator-key checks does not by itself constitute a complete security audit.

---

## 17. Future Development Roadmap

The following items represent potential improvements rather than claims of completed functionality.

### Machine Learning

- Evaluate the six-band Sentinel-2 model.
- Incorporate additional seasonal composites.
- Improve class separation.
- Expand geographically diverse validation datasets.
- Compare alternative CNN architectures.
- Evaluate model calibration and confidence estimates.

### Geospatial Intelligence

- Expand thematic map-layer coverage.
- Improve selected-area reporting.
- Add temporal land-cover comparisons.
- Expand environmental change detection.
- Improve spatial validation and area statistics.

### Platform Engineering

- Add automated backend tests.
- Expand integration testing across external services.
- Improve operational monitoring.
- Add API rate limiting.
- Improve database backup and recovery procedures.
- Expand deployment and release automation.

### Research Applications

- Explore land-use and land-cover change analysis.
- Investigate environmental monitoring applications.
- Evaluate regional vegetation and urbanization patterns.
- Explore integration with additional Earth observation datasets.

---

## 18. References and Data Sources

The project uses the following primary datasets and technologies.

### Earth Observation and Geospatial Data

- [Google Earth Engine](https://earthengine.google.com/)
- [Copernicus Sentinel-2](https://dataspace.copernicus.eu/)
- [ESA WorldCover](https://worldcover2021.esa.int/)
- [NASA Earthdata](https://www.earthdata.nasa.gov/)
- [ERA5-Land — Copernicus Climate Data Store](https://cds.climate.copernicus.eu/)

### Machine Learning and Inference

- [PyTorch](https://pytorch.org/)
- [TorchVision](https://pytorch.org/vision/stable/index.html)
- [ONNX](https://onnx.ai/)
- [ONNX Runtime](https://onnxruntime.ai/)

### Application Technologies

- [React](https://react.dev/)
- [TanStack Start](https://tanstack.com/start)
- [TanStack Router](https://tanstack.com/router)
- [FastAPI](https://fastapi.tiangolo.com/)
- [Leaflet](https://leafletjs.com/)
- [MongoDB](https://www.mongodb.com/)
- [Vercel](https://vercel.com/)
- [Render](https://render.com/)

---

## 19. Project Information

**Project:** GeoAI Earth Intelligence Platform

**Repository:** https://github.com/swayam172004/geoai-insight-sphere

**Frontend:** https://geoai-insight-sphere.vercel.app/

**Backend:** https://geoai-insight-sphere.onrender.com/

**Primary domain:** Geospatial Artificial Intelligence, Remote Sensing and Earth Observation.

**Application type:** Web-based geospatial intelligence platform.

---

## 20. Acknowledgements

This project builds upon open geospatial datasets, scientific research, open-source software and cloud-based Earth observation infrastructure.

Acknowledgement is extended to the organizations and developer communities maintaining the datasets, libraries and platforms used throughout the project.

---

<p align="center">
  <strong>GeoAI Earth Intelligence Platform</strong><br>
  <em>Turning Earth Observation Data into Geospatial Intelligence.</em>
</p>

---

## 📘 Complete Project Research & Technical Documentation

For the complete technical explanation of this project, refer to the comprehensive project documentation.

The report covers:

- Project objectives and research motivation
- System architecture and technology stack
- Geospatial datasets and remote-sensing methodology
- Environmental indices and analysis workflows
- Deep-learning methodology and model evaluation
- Backend API architecture
- Database and authentication design
- Deployment and validation
- Technical limitations and research directions
- References and data sources

**[Read the Complete GeoAI Earth Intelligence Project Documentation (PDF)](docs/GeoAI_Earth_Intelligence_Project_Documentation.pdf)**
