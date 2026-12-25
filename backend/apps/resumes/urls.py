import io
from django.conf import settings
from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.urls import include, path
from rest_framework import serializers, status, viewsets
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView
from apps.core.permissions import IsOwner
from .models import ATSAnalysis, CoverLetter, Resume, ResumeVersion

ALLOWED_UPLOAD_EXTENSIONS = (".pdf", ".docx", ".txt")


def validate_resume_upload(uploaded_file):
    name = (uploaded_file.name or "").lower()
    if not any(name.endswith(ext) for ext in ALLOWED_UPLOAD_EXTENSIONS):
        raise ValidationError("Only PDF, DOCX, and TXT files are permitted.")
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if uploaded_file.size > max_bytes:
        raise ValidationError(f"File exceeds {settings.MAX_UPLOAD_SIZE_MB}MB upload limit.")
    pos = uploaded_file.tell()
    header = uploaded_file.read(8)
    uploaded_file.seek(pos)
    if name.endswith(".pdf") and not header.startswith(b"%PDF-"):
        raise ValidationError("Uploaded PDF does not have a valid PDF file header.")
    if name.endswith(".docx") and not header.startswith(b"PK\x03\x04"):
        raise ValidationError("Uploaded DOCX does not have a valid Office archive header.")


def extract_text_in_memory(uploaded_file) -> str:
    """Extract resume text strictly in memory without writing files to local disk."""
    name = (uploaded_file.name or "").lower()
    raw_bytes = uploaded_file.read()

    if name.endswith(".txt"):
        return raw_bytes.decode("utf-8", errors="replace").strip()

    if name.endswith(".docx"):
        from docx import Document

        doc = Document(io.BytesIO(raw_bytes))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip()).strip()

    if name.endswith(".pdf"):
        import fitz

        parts: list[str] = []
        with fitz.open(stream=raw_bytes, filetype="pdf") as pdf:
            for page in pdf:
                text = page.get_text("text")
                if text:
                    parts.append(text)
        return "\n".join(parts).strip()

    raise ValidationError("Unsupported file format.")


class ResumeVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeVersion
        fields = ["id", "label", "snapshot", "created_at"]


class ResumeSerializer(serializers.ModelSerializer):
    versions = ResumeVersionSerializer(many=True, read_only=True)

    class Meta:
        model = Resume
        exclude = ["owner"]


class ATSAnalysisSerializer(serializers.ModelSerializer):
    class Meta:
        model = ATSAnalysis
        exclude = ["owner"]


class CoverLetterSerializer(serializers.ModelSerializer):
    class Meta:
        model = CoverLetter
        exclude = ["owner"]


class ResumeViewSet(viewsets.ModelViewSet):
    serializer_class = ResumeSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return Resume.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class ResumeVersionsView(APIView):
    permission_classes = [IsOwner]

    def get(self, request, resume_id):
        resume = get_object_or_404(Resume, id=resume_id, owner=request.user)
        return Response(ResumeVersionSerializer(resume.versions.all()[:15], many=True).data)

    def post(self, request, resume_id):
        resume = get_object_or_404(Resume, id=resume_id, owner=request.user)
        label = str(request.data.get("label", "Snapshot")).strip()[:120]
        snapshot = request.data.get("snapshot") or {
            "personal": resume.personal_info,
            "sections": resume.sections,
            "style": resume.style_settings,
        }
        ver = ResumeVersion.objects.create(resume=resume, label=label, snapshot=snapshot)
        return Response(ResumeVersionSerializer(ver).data, status=status.HTTP_201_CREATED)


class ATSAnalysisViewSet(viewsets.ModelViewSet):
    serializer_class = ATSAnalysisSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return ATSAnalysis.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class CoverLetterViewSet(viewsets.ModelViewSet):
    serializer_class = CoverLetterSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return CoverLetter.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class ResumeUploadValidateView(APIView):
    parser_classes = [MultiPartParser]

    def post(self, request):
        f = request.FILES.get("file")
        if not f:
            return Response({"error": "No file uploaded."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_resume_upload(f)
        except ValidationError as exc:
            return Response({"error": exc.messages[0]}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"accepted": True, "filename": f.name, "size": f.size, "storage": "in-memory"})


class ResumeExtractTextView(APIView):
    parser_classes = [MultiPartParser]

    def post(self, request):
        f = request.FILES.get("file")
        if not f:
            return Response({"error": "No file uploaded."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_resume_upload(f)
            text = extract_text_in_memory(f)
        except ValidationError as exc:
            return Response({"error": exc.messages[0]}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            return Response(
                {"error": "Could not extract text from this document. Verify it is not corrupted or encrypted."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"filename": f.name, "size": f.size, "storage": "in-memory", "text": text[:20000]})


router = DefaultRouter()
router.register("resumes", ResumeViewSet, basename="resume")
router.register("ats", ATSAnalysisViewSet, basename="ats")
router.register("cover-letters", CoverLetterViewSet, basename="cover-letter")

urlpatterns = [
    path("resumes/validate-upload/", ResumeUploadValidateView.as_view(), name="resume-validate-upload"),
    path("resumes/extract-text/", ResumeExtractTextView.as_view(), name="resume-extract-text"),
    path("resumes/<uuid:resume_id>/versions/", ResumeVersionsView.as_view(), name="resume-versions"),
    path("", include(router.urls)),
]
